import mongoose from "mongoose";
import { isDatabaseConnected } from "../../config/database.js";
import { ApiError } from "../../utils/apiError.js";
import {
  FoodListingModel,
  toPublicFoodListing,
} from "../listings/listing.model.js";
import {
  mongoListingRepository,
  type ListingRepository,
} from "../listings/listing.service.js";
import type { FoodListing, GeoPoint } from "../listings/listing.types.js";
import {
  NgoModel,
  toPublicNgoProfile,
  type NgoDocument,
} from "../ngos/ngo.model.js";
import {
  mongoNgoRepository,
  stripInternalReviewFields,
  type NgoRepository,
} from "../ngos/ngo.service.js";
import type {
  NgoAcceptedFoodType,
  PublicNgoProfile,
} from "../ngos/ngo.types.js";
import { FoodOfferModel, toPublicFoodOffer } from "./matching.model.js";
import {
  MATCHING_CONFIG,
  type DonorOfferView,
  type FoodOffer,
  type MatchReasons,
  type NgoOfferView,
  type OfferStatus,
} from "./matching.types.js";
import type { NgoOffersQuery } from "./matching.validation.js";
import type { PaginationMeta } from "../listings/listing.types.js";
import {
  defaultNotificationService,
  type NotificationService,
} from "../notifications/notification.service.js";

export interface GeoCandidateNgo {
  ngo: PublicNgoProfile;
  distanceKm: number;
}

export interface CreateOfferPersistenceItem {
  listingId: string;
  ngoId: string;
  donorId: string;
  rank: number;
  matchScore: number;
  matchReasons: MatchReasons;
  distanceKm: number;
  estimatedTravelMinutes: number | null;
}

export interface CreateCandidateOffersOptions {
  now: Date;
  pendingExpiresAt: Date;
}

export interface MatchingRepository {
  findEligibleNgoCandidatesNearPoint(params: {
    coordinates: [number, number];
    radiusKm: number;
    foodType: NgoAcceptedFoodType;
    minMealCapacity: number;
  }): Promise<GeoCandidateNgo[]>;
  findListingById(listingId: string): Promise<FoodListing | null>;
  findOffersByListingId(listingId: string): Promise<DonorOfferView[]>;
  findOffersByNgoId(params: {
    ngoId: string;
    status?: Exclude<OfferStatus, "queued">;
    page: number;
    limit: number;
  }): Promise<{ items: NgoOfferView[]; total: number }>;
  createCandidateOffers(
    listingId: string,
    items: Omit<CreateOfferPersistenceItem, "rank">[],
    options: CreateCandidateOffersOptions
  ): Promise<FoodOffer[]>;
  findOfferByIdAndNgoId(params: {
    offerId: string;
    ngoId: string;
  }): Promise<FoodOffer | null>;
  markOfferExpiredIfPending(params: {
    offerId: string;
    ngoId: string;
    now: Date;
  }): Promise<FoodOffer | null>;
  acceptOfferAndReserveListing(params: {
    offerId: string;
    ngoId: string;
    listingId: string;
    now: Date;
  }): Promise<{ offer: FoodOffer; listing: FoodListing }>;
  rejectOfferByNgo(params: {
    offerId: string;
    ngoId: string;
    now: Date;
  }): Promise<FoodOffer | null>;
  activateNextQueuedOfferForListing(params: {
    listingId: string;
    now: Date;
    expiresAt: Date;
  }): Promise<FoodOffer | null>;
}

export interface MatchingServiceDependencies {
  checkDatabaseReady?: () => boolean;
  listingRepository?: ListingRepository;
  ngoRepository?: NgoRepository;
  matchingRepository?: MatchingRepository;
  notificationService?: NotificationService;
  nowProvider?: () => Date;
}

export interface CandidateEvaluationResult {
  eligible: boolean;
  exclusionReason?: string;
  matchScore?: number;
  distanceKm?: number;
  estimatedTravelMinutes?: number | null;
  matchReasons?: MatchReasons;
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function isValidGeoPoint(location: GeoPoint | undefined): boolean {
  if (!location || location.type !== "Point") return false;
  if (!Array.isArray(location.coordinates) || location.coordinates.length !== 2) {
    return false;
  }
  const [lng, lat] = location.coordinates;
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const msg = (error as { message?: string }).message ?? "";
  return (
    msg.includes("Transaction numbers are only allowed on a replica set") ||
    msg.includes("transactions are not supported")
  );
}

function isMongoDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  return (error as { code?: unknown }).code === 11000;
}

export function computeSafeTimeFeasibility(
  safeUntil: Date,
  distanceKm: number,
  nowMs: number
): {
  feasible: boolean;
  remainingSafeMinutes: number;
  minimumSafeMinutes: number;
} {
  const remainingSafeMinutes = (safeUntil.getTime() - nowMs) / 60_000;
  const heuristicTravelMinutes =
    (distanceKm / MATCHING_CONFIG.HEURISTIC_TRAVEL_SPEED_KMH) * 60;
  const minimumSafeMinutes =
    heuristicTravelMinutes + MATCHING_CONFIG.SAFETY_BUFFER_MINUTES;

  return {
    feasible: remainingSafeMinutes > minimumSafeMinutes,
    remainingSafeMinutes,
    minimumSafeMinutes,
  };
}

/**
 * Evaluates hard eligibility and computes the deterministic 0–100 score
 * for a verified NGO candidate against a food listing.
 */
export function evaluateCandidateNgo(params: {
  listing: FoodListing;
  ngo: PublicNgoProfile;
  distanceKm: number;
  radiusKm: number;
  nowMs: number;
}): CandidateEvaluationResult {
  const { listing, ngo, distanceKm, radiusKm, nowMs } = params;

  if (ngo.verificationStatus !== "verified") {
    return { eligible: false, exclusionReason: "NGO is not verified." };
  }
  if (!ngo.isCurrentlyAccepting) {
    return {
      eligible: false,
      exclusionReason: "NGO is not currently accepting donations.",
    };
  }
  if (!isValidGeoPoint(ngo.location)) {
    return {
      eligible: false,
      exclusionReason: "NGO does not have a valid GeoJSON location.",
    };
  }
  if (!Number.isInteger(ngo.maxMealCapacity) || ngo.maxMealCapacity <= 0) {
    return {
      eligible: false,
      exclusionReason: "NGO does not have positive meal capacity.",
    };
  }
  if (listing.foodType === "unknown") {
    return {
      eligible: false,
      exclusionReason:
        "Listing foodType is unknown and excluded from automatic matching.",
    };
  }
  if (!ngo.acceptedFoodTypes.includes(listing.foodType)) {
    return {
      eligible: false,
      exclusionReason: `NGO does not accept ${listing.foodType} food.`,
    };
  }
  if (listing.quantityUnit !== "plates") {
    return {
      eligible: false,
      exclusionReason:
        "Strict meal-capacity matching only supports quantityUnit 'plates'.",
    };
  }
  if (ngo.maxMealCapacity < listing.quantity) {
    return {
      eligible: false,
      exclusionReason: `NGO capacity (${ngo.maxMealCapacity}) is below listing quantity (${listing.quantity} plates).`,
    };
  }
  if (distanceKm > radiusKm) {
    return {
      eligible: false,
      exclusionReason: `NGO is outside the ${radiusKm} km search radius.`,
    };
  }

  const {
    feasible,
    remainingSafeMinutes,
    minimumSafeMinutes,
  } = computeSafeTimeFeasibility(listing.safeUntil, distanceKm, nowMs);

  if (!feasible) {
    return {
      eligible: false,
      exclusionReason: `Remaining safe window (${Math.max(0, Math.round(remainingSafeMinutes))} min) is too short for conservative distance-based pickup feasibility.`,
    };
  }

  const { WEIGHTS } = MATCHING_CONFIG;

  const proximityScore = round2(
    WEIGHTS.PROXIMITY_MAX * Math.max(0, 1 - distanceKm / radiusKm)
  );

  // Reward sufficient right-sized capacity without always handing top score to the largest capacity
  const fitRatio = Math.min(1, listing.quantity / ngo.maxMealCapacity);
  const capacityScore = round2(
    Math.min(WEIGHTS.CAPACITY_MAX, 18 + 12 * fitRatio)
  );

  const slackMinutes = Math.max(0, remainingSafeMinutes - minimumSafeMinutes);
  const safeWindowScore = round2(
    WEIGHTS.SAFE_WINDOW_MAX * Math.min(1, slackMinutes / 120)
  );

  const availabilityScore = WEIGHTS.AVAILABILITY_MAX;

  const matchScore = round2(
    Math.min(
      100,
      proximityScore + capacityScore + safeWindowScore + availabilityScore
    )
  );

  const roundedDistanceKm = round2(distanceKm);

  return {
    eligible: true,
    matchScore,
    distanceKm: roundedDistanceKm,
    estimatedTravelMinutes: null,
    matchReasons: {
      distanceKm: roundedDistanceKm,
      foodCompatibility: `Verified match for ${listing.foodType}`,
      capacityFit: `NGO capacity ${ngo.maxMealCapacity} meals >= ${listing.quantity} plates`,
      remainingSafeMinutes: Math.round(remainingSafeMinutes),
      heuristicNote:
        "Straight-line geographic distance used; estimated travel time is null without a road routing provider.",
      breakdown: {
        proximityScore,
        capacityScore,
        safeWindowScore,
        availabilityScore,
      },
    },
  };
}

function toNgoOfferListingSummary(
  l: FoodListing
): NonNullable<NgoOfferView["listing"]> {
  return {
    id: l.id,
    foodName: l.foodName,
    description: l.description,
    category: l.category,
    quantity: l.quantity,
    quantityUnit: l.quantityUnit,
    foodType: l.foodType,
    preparedAt: l.preparedAt,
    safeUntil: l.safeUntil,
    pickupAddress: l.pickupAddress,
    location: l.location,
    status: l.status,
  };
}

export const mongoMatchingRepository: MatchingRepository = {
  async findEligibleNgoCandidatesNearPoint({
    coordinates,
    radiusKm,
    foodType,
    minMealCapacity,
  }): Promise<GeoCandidateNgo[]> {
    const docs = await NgoModel.aggregate<NgoDocument & { distanceKm: number }>([
      {
        $geoNear: {
          near: { type: "Point", coordinates },
          distanceField: "distanceKm",
          distanceMultiplier: 0.001,
          maxDistance: radiusKm * 1000,
          spherical: true,
          query: {
            verificationStatus: "verified",
            isCurrentlyAccepting: true,
            acceptedFoodTypes: foodType,
            maxMealCapacity: { $gte: minMealCapacity },
          },
        },
      },
    ]).exec();

    return docs.map((doc) => ({
      ngo: toPublicNgoProfile(doc),
      distanceKm: doc.distanceKm,
    }));
  },

  async findListingById(listingId: string): Promise<FoodListing | null> {
    const doc = await FoodListingModel.findById(listingId).exec();
    return doc ? toPublicFoodListing(doc) : null;
  },

  async findOffersByListingId(listingId: string): Promise<DonorOfferView[]> {
    const offerDocs = await FoodOfferModel.find({
      listingId: new mongoose.Types.ObjectId(listingId),
    })
      .sort({ rank: 1, createdAt: 1 })
      .exec();

    if (offerDocs.length === 0) return [];

    const ngoIds = Array.from(
      new Set(offerDocs.map((o) => String(o.ngoId)))
    ).map((id) => new mongoose.Types.ObjectId(id));

    const ngoDocs = await NgoModel.find({ _id: { $in: ngoIds } }).exec();
    const ngoMap = new Map(
      ngoDocs.map((doc) => {
        const pub = toPublicNgoProfile(doc);
        return [
          pub.id,
          {
            id: pub.id,
            organizationName: pub.organizationName,
            city: pub.city,
            district: pub.district,
            state: pub.state,
            acceptedFoodTypes: pub.acceptedFoodTypes,
            maxMealCapacity: pub.maxMealCapacity,
            isCurrentlyAccepting: pub.isCurrentlyAccepting,
            verificationStatus: pub.verificationStatus,
          },
        ];
      })
    );

    return offerDocs.map((doc) => {
      const offer = toPublicFoodOffer(doc);
      return {
        ...offer,
        ngo: ngoMap.get(offer.ngoId) ?? null,
      };
    });
  },

  async findOffersByNgoId({
    ngoId,
    status,
    page,
    limit,
  }): Promise<{ items: NgoOfferView[]; total: number }> {
    const safeStatus: Exclude<OfferStatus, "queued"> =
      status && (status as string) !== "queued" ? status : "pending";

    const filter: Record<string, unknown> = {
      ngoId: new mongoose.Types.ObjectId(ngoId),
      status: safeStatus,
    };

    const skip = (page - 1) * limit;

    const [offerDocs, total] = await Promise.all([
      FoodOfferModel.find(filter)
        .sort({ offeredAt: -1, rank: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      FoodOfferModel.countDocuments(filter).exec(),
    ]);

    if (offerDocs.length === 0) {
      return { items: [], total };
    }

    const listingIds = Array.from(
      new Set(offerDocs.map((o) => String(o.listingId)))
    ).map((id) => new mongoose.Types.ObjectId(id));

    const listingDocs = await FoodListingModel.find({
      _id: { $in: listingIds },
    }).exec();

    const listingMap = new Map(
      listingDocs.map((doc) => {
        const l = toPublicFoodListing(doc);
        return [l.id, toNgoOfferListingSummary(l)];
      })
    );

    return {
      items: offerDocs.map((doc) => {
        const offer = toPublicFoodOffer(doc);
        return {
          ...offer,
          listing: listingMap.get(offer.listingId) ?? null,
        };
      }),
      total,
    };
  },

  async createCandidateOffers(
    listingId: string,
    items: Omit<CreateOfferPersistenceItem, "rank">[],
    options: CreateCandidateOffersOptions
  ): Promise<FoodOffer[]> {
    if (items.length === 0) return [];

    const listingObjectId = new mongoose.Types.ObjectId(listingId);
    const existingOffers = await FoodOfferModel.find({
      listingId: listingObjectId,
    }).exec();

    const hasExistingPending = existingOffers.some(
      (o) => o.status === "pending"
    );
    const activeOrQueuedNgoIds = new Set(
      existingOffers
        .filter((o) => o.status === "pending" || o.status === "queued")
        .map((o) => String(o.ngoId))
    );
    let nextRank =
      existingOffers.reduce((max, o) => Math.max(max, o.rank), 0) + 1;
    let shouldPromoteNext = !hasExistingPending;

    const toInsert = items
      .filter((item) => !activeOrQueuedNgoIds.has(item.ngoId))
      .map((item) => {
        const isFirstActive = shouldPromoteNext;
        if (shouldPromoteNext) {
          shouldPromoteNext = false;
        }
        return {
          listingId: listingObjectId,
          ngoId: new mongoose.Types.ObjectId(item.ngoId),
          donorId: new mongoose.Types.ObjectId(item.donorId),
          rank: nextRank++,
          matchScore: item.matchScore,
          matchReasons: item.matchReasons,
          distanceKm: item.distanceKm,
          estimatedTravelMinutes: null,
          status: isFirstActive ? ("pending" as const) : ("queued" as const),
          offeredAt: isFirstActive ? options.now : null,
          respondedAt: null,
          expiresAt: isFirstActive ? options.pendingExpiresAt : null,
        };
      });

    if (toInsert.length === 0) return [];

    try {
      const inserted = await FoodOfferModel.insertMany(toInsert, {
        ordered: true,
      });
      return inserted.map((doc) =>
        toPublicFoodOffer(doc as unknown as Parameters<typeof toPublicFoodOffer>[0])
      );
    } catch (error: unknown) {
      if (isMongoDuplicateKeyError(error)) {
        throw new ApiError(
          409,
          "Active offers already exist for this listing or NGO.",
          "DUPLICATE_ACTIVE_OFFER"
        );
      }
      throw error;
    }
  },

  async findOfferByIdAndNgoId({
    offerId,
    ngoId,
  }): Promise<FoodOffer | null> {
    const doc = await FoodOfferModel.findOne({
      _id: new mongoose.Types.ObjectId(offerId),
      ngoId: new mongoose.Types.ObjectId(ngoId),
    }).exec();

    return doc ? toPublicFoodOffer(doc) : null;
  },

  async markOfferExpiredIfPending({
    offerId,
    ngoId,
    now,
  }): Promise<FoodOffer | null> {
    const doc = await FoodOfferModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(offerId),
        ngoId: new mongoose.Types.ObjectId(ngoId),
        status: "pending",
      },
      { $set: { status: "expired", respondedAt: now } },
      { new: true }
    ).exec();

    return doc ? toPublicFoodOffer(doc) : null;
  },

  async acceptOfferAndReserveListing({
    offerId,
    ngoId,
    listingId,
    now,
  }): Promise<{ offer: FoodOffer; listing: FoodListing }> {
    const offerObjectId = new mongoose.Types.ObjectId(offerId);
    const ngoObjectId = new mongoose.Types.ObjectId(ngoId);
    const listingObjectId = new mongoose.Types.ObjectId(listingId);

    const runAccept = async (session?: mongoose.ClientSession) => {
      const sessionOpt = session ? { session } : {};

      const reservedListing = await FoodListingModel.findOneAndUpdate(
        {
          _id: listingObjectId,
          status: "available",
          safeUntil: { $gt: now },
        },
        { $set: { status: "reserved" } },
        { new: true, runValidators: true, ...sessionOpt }
      ).exec();

      if (!reservedListing) {
        throw new ApiError(
          409,
          "Food listing is no longer available for acceptance.",
          "LISTING_NOT_AVAILABLE"
        );
      }

      const acceptedOffer = await FoodOfferModel.findOneAndUpdate(
        {
          _id: offerObjectId,
          ngoId: ngoObjectId,
          status: "pending",
          expiresAt: { $gt: now },
        },
        { $set: { status: "accepted", respondedAt: now } },
        { new: true, runValidators: true, ...sessionOpt }
      ).exec();

      if (!acceptedOffer) {
        if (!session) {
          await FoodListingModel.findOneAndUpdate(
            { _id: listingObjectId, status: "reserved" },
            { $set: { status: "available" } }
          ).exec();
        }
        throw new ApiError(
          409,
          "Offer could not be accepted in its current state.",
          "OFFER_NOT_ACCEPTABLE"
        );
      }

      await FoodOfferModel.updateMany(
        {
          listingId: listingObjectId,
          _id: { $ne: offerObjectId },
          status: { $in: ["pending", "queued"] },
        },
        { $set: { status: "cancelled", respondedAt: now } },
        sessionOpt
      ).exec();

      return {
        offer: toPublicFoodOffer(acceptedOffer),
        listing: toPublicFoodListing(reservedListing),
      };
    };

    const session = await mongoose.startSession();
    try {
      let result: { offer: FoodOffer; listing: FoodListing } | undefined;
      await session.withTransaction(async () => {
        result = await runAccept(session);
      });
      return result!;
    } catch (error: unknown) {
      if (isTransactionUnsupportedError(error)) {
        return runAccept();
      }
      throw error;
    } finally {
      await session.endSession();
    }
  },

  async rejectOfferByNgo({
    offerId,
    ngoId,
    now,
  }): Promise<FoodOffer | null> {
    const doc = await FoodOfferModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(offerId),
        ngoId: new mongoose.Types.ObjectId(ngoId),
        status: "pending",
        expiresAt: { $gt: now },
      },
      { $set: { status: "rejected", respondedAt: now } },
      { new: true, runValidators: true }
    ).exec();

    return doc ? toPublicFoodOffer(doc) : null;
  },

  async activateNextQueuedOfferForListing({
    listingId,
    now,
    expiresAt,
  }): Promise<FoodOffer | null> {
    const listingObjectId = new mongoose.Types.ObjectId(listingId);

    const existingPending = await FoodOfferModel.findOne({
      listingId: listingObjectId,
      status: "pending",
    }).exec();

    if (existingPending) {
      throw new ApiError(
        409,
        "An active pending offer already exists for this listing.",
        "ACTIVE_OFFER_ALREADY_EXISTS"
      );
    }

    const nextQueued = await FoodOfferModel.findOne({
      listingId: listingObjectId,
      status: "queued",
    })
      .sort({ rank: 1, createdAt: 1 })
      .exec();

    if (!nextQueued) {
      return null;
    }

    try {
      const activated = await FoodOfferModel.findOneAndUpdate(
        {
          _id: nextQueued._id,
          listingId: listingObjectId,
          status: "queued",
        },
        {
          $set: {
            status: "pending",
            offeredAt: now,
            expiresAt,
            respondedAt: null,
          },
        },
        { new: true, runValidators: true }
      ).exec();

      return activated ? toPublicFoodOffer(activated) : null;
    } catch (error: unknown) {
      if (isMongoDuplicateKeyError(error)) {
        throw new ApiError(
          409,
          "An active pending offer already exists for this listing.",
          "ACTIVE_OFFER_ALREADY_EXISTS"
        );
      }
      throw error;
    }
  },
};

export function createMatchingService(deps: MatchingServiceDependencies = {}) {
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const listingRepo = deps.listingRepository ?? mongoListingRepository;
  const ngoRepo = deps.ngoRepository ?? mongoNgoRepository;
  const matchingRepo = deps.matchingRepository ?? mongoMatchingRepository;
  const notificationService =
    deps.notificationService ?? defaultNotificationService;
  const nowProvider = deps.nowProvider ?? (() => new Date());

  function assertDatabaseReady(): void {
    if (!checkDatabaseReady()) {
      throw new ApiError(
        503,
        "Database service is currently unavailable.",
        "DATABASE_UNAVAILABLE"
      );
    }
  }

  async function requireVerifiedNgoProfile(userId: string) {
    const ngoReviewProfile = await ngoRepo.findByUserId(userId);
    if (!ngoReviewProfile) {
      throw new ApiError(
        404,
        "NGO profile has not been registered for this account.",
        "NGO_PROFILE_NOT_FOUND"
      );
    }
    if (ngoReviewProfile.verificationStatus !== "verified") {
      throw new ApiError(
        403,
        "Only verified NGOs can view or respond to food rescue offers.",
        "NGO_NOT_VERIFIED"
      );
    }
    return stripInternalReviewFields(ngoReviewProfile);
  }

  return {
    async generateMatchesForListing(params: {
      donorId: string;
      listingId: string;
      radiusKm?: number;
    }): Promise<{
      listingId: string;
      radiusKm: number;
      matchedCount: number;
      offers: FoodOffer[];
      message: string;
    }> {
      assertDatabaseReady();

      const radiusKm = params.radiusKm ?? MATCHING_CONFIG.DEFAULT_RADIUS_KM;
      const listing = await listingRepo.findByIdAndDonor({
        listingId: params.listingId,
        donorId: params.donorId,
      });

      if (!listing) {
        throw new ApiError(404, "Food listing not found.", "LISTING_NOT_FOUND");
      }

      if (listing.status !== "available") {
        throw new ApiError(
          409,
          `Cannot match a listing with status '${listing.status}'.`,
          "LISTING_NOT_MATCHABLE"
        );
      }

      const now = nowProvider();
      const nowMs = now.getTime();

      if (listing.safeUntil.getTime() <= nowMs) {
        throw new ApiError(
          400,
          "Expired food listings cannot be matched.",
          "LISTING_EXPIRED"
        );
      }

      if (listing.quantity <= 0 || !isValidGeoPoint(listing.location)) {
        throw new ApiError(
          400,
          "Listing must have positive quantity and valid coordinates.",
          "LISTING_INVALID_FOR_MATCHING"
        );
      }

      if (listing.foodType === "unknown") {
        return {
          listingId: listing.id,
          radiusKm,
          matchedCount: 0,
          offers: [],
          message:
            "Listing foodType is 'unknown' and was excluded from automatic matching.",
        };
      }

      if (listing.quantityUnit !== "plates") {
        return {
          listingId: listing.id,
          radiusKm,
          matchedCount: 0,
          offers: [],
          message:
            "Strict meal-capacity matching only supports quantityUnit 'plates'; non-plate quantities are excluded in Module 5.",
        };
      }

      const rawCandidates =
        await matchingRepo.findEligibleNgoCandidatesNearPoint({
          coordinates: listing.location.coordinates,
          radiusKm,
          foodType: listing.foodType,
          minMealCapacity: listing.quantity,
        });

      const scoredCandidates = rawCandidates
        .map(({ ngo, distanceKm }) => ({
          ngo,
          evaluation: evaluateCandidateNgo({
            listing,
            ngo,
            distanceKm,
            radiusKm,
            nowMs,
          }),
        }))
        .filter(
          (
            item
          ): item is {
            ngo: PublicNgoProfile;
            evaluation: Required<
              Pick<
                CandidateEvaluationResult,
                | "matchScore"
                | "distanceKm"
                | "estimatedTravelMinutes"
                | "matchReasons"
              >
            > & { eligible: true };
          } => item.evaluation.eligible
        )
        .sort((a, b) => {
          if (b.evaluation.matchScore !== a.evaluation.matchScore) {
            return b.evaluation.matchScore - a.evaluation.matchScore;
          }
          if (a.evaluation.distanceKm !== b.evaluation.distanceKm) {
            return a.evaluation.distanceKm - b.evaluation.distanceKm;
          }
          return a.ngo.id.localeCompare(b.ngo.id);
        });

      if (scoredCandidates.length === 0) {
        return {
          listingId: listing.id,
          radiusKm,
          matchedCount: 0,
          offers: [],
          message: "No eligible verified NGOs found within the search radius.",
        };
      }

      const responseDeadlineMs =
        nowMs + MATCHING_CONFIG.DEFAULT_OFFER_RESPONSE_WINDOW_MINUTES * 60_000;
      const pendingExpiresAt = new Date(
        Math.min(responseDeadlineMs, listing.safeUntil.getTime())
      );

      const createdOffers = await matchingRepo.createCandidateOffers(
        listing.id,
        scoredCandidates.map(({ ngo, evaluation }) => ({
          listingId: listing.id,
          ngoId: ngo.id,
          donorId: listing.donorId,
          matchScore: evaluation.matchScore,
          matchReasons: evaluation.matchReasons,
          distanceKm: evaluation.distanceKm,
          estimatedTravelMinutes: null,
        })),
        { now, pendingExpiresAt }
      );

      const pendingOffer = createdOffers.find((o) => o.status === "pending");
      if (pendingOffer) {
        const ngoProfile = await ngoRepo.findById(pendingOffer.ngoId);
        if (ngoProfile?.userId) {
          await notificationService.notifyOfferReceived({
            ngoUserId: ngoProfile.userId,
            offerId: pendingOffer.id,
            listingFoodName: listing.foodName,
          });
        }
      }

      return {
        listingId: listing.id,
        radiusKm,
        matchedCount: createdOffers.length,
        offers: createdOffers,
        message:
          createdOffers.length > 0
            ? `Persisted ${createdOffers.length} ranked candidate offer(s) with rank #1 active.`
            : "All eligible NGOs already have active or queued offers for this listing.",
      };
    },

    async getOffersForDonorListing(params: {
      donorId: string;
      listingId: string;
    }): Promise<{ listingId: string; offers: DonorOfferView[] }> {
      assertDatabaseReady();

      const listing = await listingRepo.findByIdAndDonor({
        listingId: params.listingId,
        donorId: params.donorId,
      });
      if (!listing) {
        throw new ApiError(404, "Food listing not found.", "LISTING_NOT_FOUND");
      }

      const offers = await matchingRepo.findOffersByListingId(listing.id);
      return {
        listingId: listing.id,
        offers,
      };
    },

    async getOffersForNgo(params: {
      userId: string;
      query: NgoOffersQuery;
    }): Promise<{ offers: NgoOfferView[]; pagination: PaginationMeta }> {
      assertDatabaseReady();

      const ngo = await requireVerifiedNgoProfile(params.userId);
      const { items, total } = await matchingRepo.findOffersByNgoId({
        ngoId: ngo.id,
        status: params.query.status,
        page: params.query.page,
        limit: params.query.limit,
      });

      return {
        offers: items,
        pagination: {
          page: params.query.page,
          limit: params.query.limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / params.query.limit),
        },
      };
    },

    async getOfferByIdForNgo(params: {
      userId: string;
      offerId: string;
    }): Promise<{ offer: NgoOfferView }> {
      assertDatabaseReady();

      const ngo = await requireVerifiedNgoProfile(params.userId);
      const offer = await matchingRepo.findOfferByIdAndNgoId({
        offerId: params.offerId,
        ngoId: ngo.id,
      });

      // Queued offers and offers owned by other NGOs must not be disclosed
      if (!offer || offer.status === "queued") {
        throw new ApiError(404, "Offer not found.", "OFFER_NOT_FOUND");
      }

      const listing = await matchingRepo.findListingById(offer.listingId);
      return {
        offer: {
          ...offer,
          listing: listing ? toNgoOfferListingSummary(listing) : null,
        },
      };
    },

    async acceptOffer(params: {
      userId: string;
      offerId: string;
    }): Promise<{ offer: FoodOffer; listing: FoodListing }> {
      assertDatabaseReady();

      const ngo = await requireVerifiedNgoProfile(params.userId);
      const offer = await matchingRepo.findOfferByIdAndNgoId({
        offerId: params.offerId,
        ngoId: ngo.id,
      });

      if (!offer) {
        throw new ApiError(404, "Offer not found.", "OFFER_NOT_FOUND");
      }

      if (offer.status !== "pending") {
        throw new ApiError(
          409,
          `Offer with status '${offer.status}' cannot be accepted.`,
          "OFFER_NOT_PENDING"
        );
      }

      const now = nowProvider();
      if (!offer.expiresAt || offer.expiresAt.getTime() <= now.getTime()) {
        const expired = await matchingRepo.markOfferExpiredIfPending({
          offerId: offer.id,
          ngoId: ngo.id,
          now,
        });
        if (expired) {
          await notificationService.notifyOfferExpired({
            ngoUserId: params.userId,
            offerId: expired.id,
          });
        }
        throw new ApiError(
          409,
          "Offer has expired and can no longer be accepted.",
          "OFFER_EXPIRED"
        );
      }

      const listing = await matchingRepo.findListingById(offer.listingId);
      if (!listing || listing.status !== "available") {
        throw new ApiError(
          409,
          "Food listing is no longer available.",
          "LISTING_NOT_AVAILABLE"
        );
      }
      if (listing.safeUntil.getTime() <= now.getTime()) {
        throw new ApiError(
          409,
          "Food listing safe-until deadline has elapsed.",
          "LISTING_EXPIRED"
        );
      }

      const acceptedResult = await matchingRepo.acceptOfferAndReserveListing({
        offerId: offer.id,
        ngoId: ngo.id,
        listingId: offer.listingId,
        now,
      });

      await notificationService.notifyOfferAccepted({
        donorId: listing.donorId,
        offerId: acceptedResult.offer.id,
        ngoOrganizationName: ngo.organizationName,
      });

      return acceptedResult;
    },

    async rejectOffer(params: {
      userId: string;
      offerId: string;
    }): Promise<{ offer: FoodOffer }> {
      assertDatabaseReady();

      const ngo = await requireVerifiedNgoProfile(params.userId);
      const offer = await matchingRepo.findOfferByIdAndNgoId({
        offerId: params.offerId,
        ngoId: ngo.id,
      });

      if (!offer) {
        throw new ApiError(404, "Offer not found.", "OFFER_NOT_FOUND");
      }

      if (offer.status !== "pending") {
        throw new ApiError(
          409,
          `Offer with status '${offer.status}' cannot be rejected.`,
          "OFFER_NOT_PENDING"
        );
      }

      const now = nowProvider();
      if (!offer.expiresAt || offer.expiresAt.getTime() <= now.getTime()) {
        const expired = await matchingRepo.markOfferExpiredIfPending({
          offerId: offer.id,
          ngoId: ngo.id,
          now,
        });
        if (expired) {
          await notificationService.notifyOfferExpired({
            ngoUserId: params.userId,
            offerId: expired.id,
          });
        }
        throw new ApiError(
          409,
          "Expired offers cannot be rejected.",
          "OFFER_EXPIRED"
        );
      }

      const rejected = await matchingRepo.rejectOfferByNgo({
        offerId: offer.id,
        ngoId: ngo.id,
        now,
      });

      if (!rejected) {
        throw new ApiError(
          409,
          "Offer could not be rejected in its current state.",
          "OFFER_NOT_PENDING"
        );
      }

      await notificationService.notifyOfferRejected({
        donorId: rejected.donorId,
        offerId: rejected.id,
        ngoOrganizationName: ngo.organizationName,
      });

      console.info(
        JSON.stringify({
          module: "matching",
          event: "offer_rejected",
          listingId: rejected.listingId,
          offerId: rejected.id,
          ngoId: rejected.ngoId,
          rank: rejected.rank,
        })
      );

      return { offer: rejected };
    },

    /**
     * Module 6 handoff operation: activates the lowest-rank `queued` offer
     * for an available, non-expired listing as `pending` with a fresh response
     * deadline capped by `listing.safeUntil`.
     */
    async activateNextQueuedOffer(params: {
      listingId: string;
      responseWindowMinutes?: number;
    }): Promise<{
      activated: boolean;
      offer: FoodOffer | null;
      message: string;
    }> {
      assertDatabaseReady();

      const listing = await matchingRepo.findListingById(params.listingId);
      if (!listing) {
        throw new ApiError(404, "Food listing not found.", "LISTING_NOT_FOUND");
      }

      if (listing.status !== "available") {
        throw new ApiError(
          409,
          `Cannot activate queued offers for a listing with status '${listing.status}'.`,
          "LISTING_NOT_MATCHABLE"
        );
      }

      const now = nowProvider();
      if (listing.safeUntil.getTime() <= now.getTime()) {
        throw new ApiError(
          409,
          "Expired food listings cannot activate queued offers.",
          "LISTING_EXPIRED"
        );
      }

      const windowMinutes =
        params.responseWindowMinutes ??
        MATCHING_CONFIG.DEFAULT_OFFER_RESPONSE_WINDOW_MINUTES;
      const responseDeadlineMs = now.getTime() + windowMinutes * 60_000;
      const expiresAt = new Date(
        Math.min(responseDeadlineMs, listing.safeUntil.getTime())
      );

      const activatedOffer =
        await matchingRepo.activateNextQueuedOfferForListing({
          listingId: listing.id,
          now,
          expiresAt,
        });

      if (!activatedOffer) {
        return {
          activated: false,
          offer: null,
          message: "No queued offers remaining for this listing.",
        };
      }

      const activatedNgo = await ngoRepo.findById(activatedOffer.ngoId);
      if (activatedNgo?.userId) {
        await notificationService.notifyNextNgoOfferActivated({
          ngoUserId: activatedNgo.userId,
          offerId: activatedOffer.id,
          listingFoodName: listing.foodName,
        });
      }

      return {
        activated: true,
        offer: activatedOffer,
        message: `Activated queued offer rank #${activatedOffer.rank} as pending.`,
      };
    },
  };
}

export const matchingService = createMatchingService();
