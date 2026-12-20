import mongoose from "mongoose";
import { isDatabaseConnected } from "../../config/database.js";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import {
  FoodListingModel,
  toPublicFoodListing,
} from "../listings/listing.model.js";
import type {
  FoodCategory,
  FoodListing,
  FoodType,
  GeoPoint,
  ListingStatus,
  PaginationMeta,
  QuantityUnit,
} from "../listings/listing.types.js";
import { FoodOfferModel, toPublicFoodOffer } from "../matching/matching.model.js";
import type { FoodOffer } from "../matching/matching.types.js";
import {
  mongoNgoRepository,
  stripInternalReviewFields,
  type NgoRepository,
} from "../ngos/ngo.service.js";
import type { PublicNgoProfile } from "../ngos/ngo.types.js";
import {
  defaultNotificationService,
  type NotificationService,
} from "../notifications/notification.service.js";
import {
  defaultObjectStorageService,
  type ObjectStorageService,
} from "../uploads/s3.service.js";
import type { PresignedDownloadItem } from "../uploads/upload.types.js";
import { UserModel, toPublicUserProfile } from "../users/user.model.js";
import type { UserProfile } from "../users/user.types.js";
import {
  defaultOtpService,
  type OtpPurpose,
  type OtpSecurityService,
} from "./otp.service.js";
import {
  FoodRescueModel,
  toInternalFoodRescue,
  toPublicFoodRescue,
} from "./pickup.model.js";
import type {
  InternalFoodRescue,
  OtpStoredState,
  PublicFoodRescue,
  RescueAuditEvent,
  RescueAuditEventType,
  RescueProofMetadata,
  RescueStatus,
} from "./pickup.types.js";
import type { ListRescuesQuery } from "./pickup.validation.js";

export interface RescueParticipantListingSummary {
  id: string;
  foodName: string;
  description: string | null;
  category: FoodCategory;
  quantity: number;
  quantityUnit: QuantityUnit;
  foodType: FoodType;
  preparedAt: Date;
  safeUntil: Date;
  pickupAddress: string;
  location: GeoPoint;
  status: ListingStatus;
}

export interface RescueParticipantNgoSummary {
  id: string;
  organizationName: string;
  addressLine: string;
  city: string;
  district: string;
  state: string;
  postalCode: string;
  location: GeoPoint;
}

export interface ParticipantRescueDetailsResult {
  rescue: PublicFoodRescue;
  listing: RescueParticipantListingSummary | null;
  ngo: RescueParticipantNgoSummary | null;
}

function toRescueParticipantListingSummary(
  listing: FoodListing
): RescueParticipantListingSummary {
  return {
    id: listing.id,
    foodName: listing.foodName,
    description: listing.description,
    category: listing.category,
    quantity: listing.quantity,
    quantityUnit: listing.quantityUnit,
    foodType: listing.foodType,
    preparedAt: listing.preparedAt,
    safeUntil: listing.safeUntil,
    pickupAddress: listing.pickupAddress,
    location: listing.location,
    status: listing.status,
  };
}

function toRescueParticipantNgoSummary(
  ngo: PublicNgoProfile
): RescueParticipantNgoSummary {
  return {
    id: ngo.id,
    organizationName: ngo.organizationName,
    addressLine: ngo.addressLine,
    city: ngo.city,
    district: ngo.district,
    state: ngo.state,
    postalCode: ngo.postalCode,
    location: ngo.location,
  };
}

export interface CreateRescuePersistenceData {
  id?: string;
  listingId: string;
  offerId: string;
  donorId: string;
  ngoId: string;
  ngoUserId: string;
  volunteerId: string;
  assignedBy: string;
  assignedAt: Date;
  pickupOtp: OtpStoredState;
  deliveryOtp: OtpStoredState;
  auditTrail: RescueAuditEvent[];
}

export interface PickupRepository {
  findOfferById(offerId: string): Promise<FoodOffer | null>;
  findListingById(listingId: string): Promise<FoodListing | null>;
  findUserById(userId: string): Promise<UserProfile | null>;
  findRescueById(rescueId: string): Promise<InternalFoodRescue | null>;
  findActiveOrDeliveredRescueByOfferId(
    offerId: string
  ): Promise<InternalFoodRescue | null>;
  createRescue(data: CreateRescuePersistenceData): Promise<PublicFoodRescue>;
  findManyForActor(params: {
    actorField: "ngoId" | "volunteerId" | "donorId";
    actorId: string;
    status?: RescueStatus;
    page: number;
    limit: number;
  }): Promise<{ items: PublicFoodRescue[]; total: number }>;
  reassignVolunteer(params: {
    rescueId: string;
    ngoId: string;
    newVolunteerId: string;
    actorId: string;
    previousVolunteerId: string;
    now: Date;
  }): Promise<PublicFoodRescue | null>;
  recordOtpFailure(params: {
    rescueId: string;
    purpose: OtpPurpose;
    actorId: string;
    now: Date;
  }): Promise<InternalFoodRescue | null>;
  regenerateOtp(params: {
    rescueId: string;
    purpose: OtpPurpose;
    expectedStatus: RescueStatus | readonly RescueStatus[];
    newOtpState: OtpStoredState;
    actorId: string;
    now: Date;
  }): Promise<InternalFoodRescue | null>;
  completePickupVerification(params: {
    rescueId: string;
    volunteerId: string;
    now: Date;
  }): Promise<PublicFoodRescue | null>;
  completeDeliveryVerification(params: {
    rescueId: string;
    ngoId: string;
    listingId: string;
    actorId: string;
    now: Date;
  }): Promise<{ rescue: PublicFoodRescue; listing: FoodListing }>;
  attachProofImage(params: {
    rescueId: string;
    proofField: "pickupProof" | "deliveryProof";
    proof: RescueProofMetadata;
    eventType: "pickup_proof_attached" | "delivery_proof_attached";
    actorId: string;
    now: Date;
  }): Promise<PublicFoodRescue | null>;
  cancelRescueAndListing(params: {
    rescueId: string;
    listingId: string;
    actorId: string;
    reason: string;
    now: Date;
  }): Promise<{ rescue: PublicFoodRescue; listing: FoodListing }>;
}

export interface PickupServiceDependencies {
  checkDatabaseReady?: () => boolean;
  repository?: PickupRepository;
  ngoRepository?: NgoRepository;
  storageService?: ObjectStorageService;
  otpService?: OtpSecurityService;
  notificationService?: NotificationService;
  nowProvider?: () => Date;
  isProductionProvider?: () => boolean;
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

export const mongoPickupRepository: PickupRepository = {
  async findOfferById(offerId: string): Promise<FoodOffer | null> {
    const doc = await FoodOfferModel.findById(offerId).exec();
    return doc ? toPublicFoodOffer(doc) : null;
  },

  async findListingById(listingId: string): Promise<FoodListing | null> {
    const doc = await FoodListingModel.findById(listingId).exec();
    return doc ? toPublicFoodListing(doc) : null;
  },

  async findUserById(userId: string): Promise<UserProfile | null> {
    const doc = await UserModel.findById(userId).exec();
    return doc ? toPublicUserProfile(doc) : null;
  },

  async findRescueById(rescueId: string): Promise<InternalFoodRescue | null> {
    const doc = await FoodRescueModel.findById(rescueId).exec();
    return doc ? toInternalFoodRescue(doc) : null;
  },

  async findActiveOrDeliveredRescueByOfferId(
    offerId: string
  ): Promise<InternalFoodRescue | null> {
    const doc = await FoodRescueModel.findOne({
      offerId: new mongoose.Types.ObjectId(offerId),
      status: { $in: ["assigned", "in_transit", "delivered"] },
    }).exec();
    return doc ? toInternalFoodRescue(doc) : null;
  },

  async createRescue(
    data: CreateRescuePersistenceData
  ): Promise<PublicFoodRescue> {
    try {
      const doc = await FoodRescueModel.create({
        ...(data.id ? { _id: new mongoose.Types.ObjectId(data.id) } : {}),
        listingId: new mongoose.Types.ObjectId(data.listingId),
        offerId: new mongoose.Types.ObjectId(data.offerId),
        donorId: new mongoose.Types.ObjectId(data.donorId),
        ngoId: new mongoose.Types.ObjectId(data.ngoId),
        ngoUserId: new mongoose.Types.ObjectId(data.ngoUserId),
        volunteerId: new mongoose.Types.ObjectId(data.volunteerId),
        assignedBy: new mongoose.Types.ObjectId(data.assignedBy),
        assignedAt: data.assignedAt,
        status: "assigned",
        pickupOtp: data.pickupOtp,
        deliveryOtp: data.deliveryOtp,
        pickupProof: null,
        deliveryProof: null,
        cancelledAt: null,
        cancelledBy: null,
        cancellationReason: null,
        auditTrail: data.auditTrail.map((evt) => ({
          eventType: evt.eventType,
          actorId: new mongoose.Types.ObjectId(evt.actorId),
          timestamp: evt.timestamp,
          ...(evt.metadata ? { metadata: evt.metadata } : {}),
        })),
      });

      return toPublicFoodRescue(doc);
    } catch (error: unknown) {
      if (isMongoDuplicateKeyError(error)) {
        throw new ApiError(
          409,
          "An active or completed rescue already exists for this offer.",
          "RESCUE_ALREADY_EXISTS"
        );
      }
      throw error;
    }
  },

  async findManyForActor({ actorField, actorId, status, page, limit }) {
    const filter: Record<string, unknown> = {
      [actorField]: new mongoose.Types.ObjectId(actorId),
    };
    if (status) {
      filter.status = status;
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      FoodRescueModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      FoodRescueModel.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map((d) => toPublicFoodRescue(d)),
      total,
    };
  },

  async reassignVolunteer({
    rescueId,
    ngoId,
    newVolunteerId,
    actorId,
    previousVolunteerId,
    now,
  }): Promise<PublicFoodRescue | null> {
    const doc = await FoodRescueModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(rescueId),
        ngoId: new mongoose.Types.ObjectId(ngoId),
        status: "assigned",
        "pickupOtp.verifiedAt": null,
      },
      {
        $set: {
          volunteerId: new mongoose.Types.ObjectId(newVolunteerId),
        },
        $push: {
          auditTrail: {
            eventType: "volunteer_reassigned",
            actorId: new mongoose.Types.ObjectId(actorId),
            timestamp: now,
            metadata: {
              previousVolunteerId,
              newVolunteerId,
            },
          },
        },
      },
      { new: true, runValidators: true }
    ).exec();

    return doc ? toPublicFoodRescue(doc) : null;
  },

  async recordOtpFailure({
    rescueId,
    purpose,
    actorId,
    now,
  }): Promise<InternalFoodRescue | null> {
    const otpField = purpose === "pickup" ? "pickupOtp" : "deliveryOtp";
    const eventType: RescueAuditEventType =
      purpose === "pickup"
        ? "pickup_verification_failed"
        : "delivery_verification_failed";

    const doc = await FoodRescueModel.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(rescueId) },
      {
        $inc: { [`${otpField}.attempts`]: 1 },
        $set: { [`${otpField}.lastAttemptAt`]: now },
        $push: {
          auditTrail: {
            eventType,
            actorId: new mongoose.Types.ObjectId(actorId),
            timestamp: now,
          },
        },
      },
      { new: true }
    ).exec();

    return doc ? toInternalFoodRescue(doc) : null;
  },

  async regenerateOtp({
    rescueId,
    purpose,
    expectedStatus,
    newOtpState,
    actorId,
    now,
  }): Promise<InternalFoodRescue | null> {
    const otpField = purpose === "pickup" ? "pickupOtp" : "deliveryOtp";
    const eventType: RescueAuditEventType =
      purpose === "pickup"
        ? "pickup_otp_regenerated"
        : "delivery_otp_regenerated";

    const statusFilter = Array.isArray(expectedStatus)
      ? { $in: expectedStatus }
      : expectedStatus;

    const doc = await FoodRescueModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(rescueId),
        status: statusFilter,
        [`${otpField}.verifiedAt`]: null,
      },
      {
        $set: { [otpField]: newOtpState },
        $push: {
          auditTrail: {
            eventType,
            actorId: new mongoose.Types.ObjectId(actorId),
            timestamp: now,
          },
        },
      },
      { new: true }
    ).exec();

    return doc ? toInternalFoodRescue(doc) : null;
  },

  async completePickupVerification({
    rescueId,
    volunteerId,
    now,
  }): Promise<PublicFoodRescue | null> {
    const doc = await FoodRescueModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(rescueId),
        volunteerId: new mongoose.Types.ObjectId(volunteerId),
        status: "assigned",
        "pickupOtp.verifiedAt": null,
      },
      {
        $set: {
          status: "in_transit",
          "pickupOtp.verifiedAt": now,
          "pickupOtp.encrypted": null,
        },
        $push: {
          auditTrail: {
            $each: [
              {
                eventType: "pickup_verification_succeeded",
                actorId: new mongoose.Types.ObjectId(volunteerId),
                timestamp: now,
              },
              {
                eventType: "pickup_completed",
                actorId: new mongoose.Types.ObjectId(volunteerId),
                timestamp: now,
              },
            ],
          },
        },
      },
      { new: true, runValidators: true }
    ).exec();

    return doc ? toPublicFoodRescue(doc) : null;
  },

  async completeDeliveryVerification({
    rescueId,
    ngoId,
    listingId,
    actorId,
    now,
  }): Promise<{ rescue: PublicFoodRescue; listing: FoodListing }> {
    const rescueObjectId = new mongoose.Types.ObjectId(rescueId);
    const ngoObjectId = new mongoose.Types.ObjectId(ngoId);
    const listingObjectId = new mongoose.Types.ObjectId(listingId);
    const actorObjectId = new mongoose.Types.ObjectId(actorId);

    const runDelivery = async (session?: mongoose.ClientSession) => {
      const sessionOpt = session ? { session } : {};

      const previousRescue = !session
        ? await FoodRescueModel.findOne({
            _id: rescueObjectId,
            ngoId: ngoObjectId,
            status: "in_transit",
            "deliveryOtp.verifiedAt": null,
          }).exec()
        : null;

      const updatedRescue = await FoodRescueModel.findOneAndUpdate(
        {
          _id: rescueObjectId,
          ngoId: ngoObjectId,
          status: "in_transit",
          "deliveryOtp.verifiedAt": null,
        },
        {
          $set: {
            status: "delivered",
            "deliveryOtp.verifiedAt": now,
            "deliveryOtp.encrypted": null,
          },
          $push: {
            auditTrail: {
              $each: [
                {
                  eventType: "delivery_verification_succeeded",
                  actorId: actorObjectId,
                  timestamp: now,
                },
                {
                  eventType: "delivery_completed",
                  actorId: actorObjectId,
                  timestamp: now,
                },
              ],
            },
          },
        },
        { new: true, runValidators: true, ...sessionOpt }
      ).exec();

      if (!updatedRescue) {
        throw new ApiError(
          409,
          "Rescue cannot complete delivery in its current state.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const updatedListing = await FoodListingModel.findOneAndUpdate(
        {
          _id: listingObjectId,
          status: "reserved",
        },
        { $set: { status: "collected" } },
        { new: true, runValidators: true, ...sessionOpt }
      ).exec();

      if (!updatedListing) {
        if (!session && previousRescue) {
          await FoodRescueModel.findByIdAndUpdate(rescueObjectId, {
            $set: {
              status: previousRescue.status,
              "deliveryOtp.verifiedAt": previousRescue.deliveryOtp.verifiedAt,
              "deliveryOtp.encrypted": previousRescue.deliveryOtp.encrypted,
              auditTrail: previousRescue.auditTrail,
            },
          }).exec();
        }
        throw new ApiError(
          409,
          "Associated listing is not in reserved state.",
          "LISTING_NOT_COLLECTABLE"
        );
      }

      return {
        rescue: toPublicFoodRescue(updatedRescue),
        listing: toPublicFoodListing(updatedListing),
      };
    };

    const session = await mongoose.startSession();
    try {
      let result:
        | { rescue: PublicFoodRescue; listing: FoodListing }
        | undefined;
      await session.withTransaction(async () => {
        result = await runDelivery(session);
      });
      return result!;
    } catch (error: unknown) {
      if (isTransactionUnsupportedError(error)) {
        return runDelivery();
      }
      throw error;
    } finally {
      await session.endSession();
    }
  },

  async attachProofImage({
    rescueId,
    proofField,
    proof,
    eventType,
    actorId,
    now,
  }): Promise<PublicFoodRescue | null> {
    const doc = await FoodRescueModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(rescueId),
        status: { $in: ["assigned", "in_transit"] },
      },
      {
        $set: {
          [proofField]: {
            objectKey: proof.objectKey,
            contentType: proof.contentType,
            size: proof.size,
            uploadedAt: proof.uploadedAt,
            uploadedBy: new mongoose.Types.ObjectId(proof.uploadedBy),
          },
        },
        $push: {
          auditTrail: {
            eventType,
            actorId: new mongoose.Types.ObjectId(actorId),
            timestamp: now,
            metadata: {
              objectKey: proof.objectKey,
              contentType: proof.contentType,
              size: proof.size,
            },
          },
        },
      },
      { new: true, runValidators: true }
    ).exec();

    return doc ? toPublicFoodRescue(doc) : null;
  },

  async cancelRescueAndListing({
    rescueId,
    listingId,
    actorId,
    reason,
    now,
  }): Promise<{ rescue: PublicFoodRescue; listing: FoodListing }> {
    const rescueObjectId = new mongoose.Types.ObjectId(rescueId);
    const listingObjectId = new mongoose.Types.ObjectId(listingId);
    const actorObjectId = new mongoose.Types.ObjectId(actorId);

    const runCancel = async (session?: mongoose.ClientSession) => {
      const sessionOpt = session ? { session } : {};

      const cancelledRescue = await FoodRescueModel.findOneAndUpdate(
        {
          _id: rescueObjectId,
          status: { $in: ["assigned", "in_transit"] },
        },
        {
          $set: {
            status: "cancelled",
            cancelledAt: now,
            cancelledBy: actorObjectId,
            cancellationReason: reason,
            "pickupOtp.encrypted": null,
            "deliveryOtp.encrypted": null,
          },
          $push: {
            auditTrail: {
              eventType: "rescue_cancelled",
              actorId: actorObjectId,
              timestamp: now,
              metadata: { reason },
            },
          },
        },
        { new: true, runValidators: true, ...sessionOpt }
      ).exec();

      if (!cancelledRescue) {
        throw new ApiError(
          409,
          "Rescue cannot be cancelled in its current state.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      // Never reopen a cancelled rescue's listing back to 'available'
      const updatedListing = await FoodListingModel.findOneAndUpdate(
        {
          _id: listingObjectId,
          status: "reserved",
        },
        { $set: { status: "cancelled" } },
        { new: true, runValidators: true, ...sessionOpt }
      ).exec();

      const finalListing =
        updatedListing ??
        (await FoodListingModel.findById(listingObjectId, null, sessionOpt).exec());

      if (!finalListing) {
        throw new ApiError(404, "Listing not found.", "LISTING_NOT_FOUND");
      }

      return {
        rescue: toPublicFoodRescue(cancelledRescue),
        listing: toPublicFoodListing(finalListing),
      };
    };

    const session = await mongoose.startSession();
    try {
      let result:
        | { rescue: PublicFoodRescue; listing: FoodListing }
        | undefined;
      await session.withTransaction(async () => {
        result = await runCancel(session);
      });
      return result!;
    } catch (error: unknown) {
      if (isTransactionUnsupportedError(error)) {
        return runCancel();
      }
      throw error;
    } finally {
      await session.endSession();
    }
  },
};

export function createPickupService(deps: PickupServiceDependencies = {}) {
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const repo = deps.repository ?? mongoPickupRepository;
  const ngoRepo = deps.ngoRepository ?? mongoNgoRepository;
  const storageService = deps.storageService ?? defaultObjectStorageService;
  const otpService = deps.otpService ?? defaultOtpService;
  const notificationService =
    deps.notificationService ?? defaultNotificationService;
  const nowProvider = deps.nowProvider ?? (() => new Date());
  const isProductionProvider =
    deps.isProductionProvider ?? (() => env.isProduction);

  function assertDatabaseReady(): void {
    if (!checkDatabaseReady()) {
      throw new ApiError(
        503,
        "Database service is currently unavailable.",
        "DATABASE_UNAVAILABLE"
      );
    }
  }

  async function requireVerifiedNgo(userId: string) {
    const ngo = await ngoRepo.findByUserId(userId);
    if (!ngo) {
      throw new ApiError(
        404,
        "NGO profile has not been registered for this account.",
        "NGO_PROFILE_NOT_FOUND"
      );
    }
    if (ngo.verificationStatus !== "verified") {
      throw new ApiError(
        403,
        "Only verified NGOs can manage rescues.",
        "NGO_NOT_VERIFIED"
      );
    }
    return stripInternalReviewFields(ngo);
  }

  async function validateAssignableVolunteer(volunteerId: string) {
    const volunteer = await repo.findUserById(volunteerId);
    if (!volunteer) {
      throw new ApiError(404, "Volunteer user not found.", "VOLUNTEER_NOT_FOUND");
    }
    if (volunteer.role !== "volunteer") {
      throw new ApiError(
        400,
        "Target user does not have the volunteer role.",
        "INVALID_VOLUNTEER_ROLE"
      );
    }
    if (volunteer.accountStatus !== "active") {
      throw new ApiError(
        409,
        "Target volunteer account is suspended.",
        "VOLUNTEER_ACCOUNT_SUSPENDED"
      );
    }
    return volunteer;
  }

  async function verifyOtpOrThrow(params: {
    rescue: InternalFoodRescue;
    purpose: OtpPurpose;
    submittedOtp: string;
    actorId: string;
    now: Date;
  }): Promise<void> {
    const { rescue, purpose, submittedOtp, actorId, now } = params;
    const otpState = purpose === "pickup" ? rescue.pickupOtp : rescue.deliveryOtp;

    if (otpState.verifiedAt !== null) {
      throw new ApiError(
        409,
        `${purpose === "pickup" ? "Pickup" : "Delivery"} OTP has already been verified.`,
        "OTP_ALREADY_USED"
      );
    }

    if (!otpState.hash || !otpState.expiresAt) {
      throw new ApiError(
        400,
        "OTP has not been generated for this rescue.",
        "OTP_NOT_GENERATED"
      );
    }

    if (otpState.attempts >= otpService.maxAttempts) {
      throw new ApiError(
        429,
        "Maximum OTP verification attempts exceeded. Regenerate a new OTP.",
        "OTP_MAX_ATTEMPTS_EXCEEDED"
      );
    }

    if (otpState.expiresAt.getTime() <= now.getTime()) {
      throw new ApiError(
        400,
        "OTP has expired. Request a new OTP.",
        "OTP_EXPIRED"
      );
    }

    const isValid = otpService.verifyOtpHash({
      otp: submittedOtp,
      purpose,
      rescueScopeId: rescue.id,
      storedHash: otpState.hash,
    });

    if (!isValid) {
      const updated = await repo.recordOtpFailure({
        rescueId: rescue.id,
        purpose,
        actorId,
        now,
      });

      const updatedAttempts =
        purpose === "pickup"
          ? (updated?.pickupOtp.attempts ?? otpState.attempts + 1)
          : (updated?.deliveryOtp.attempts ?? otpState.attempts + 1);

      if (updatedAttempts >= otpService.maxAttempts) {
        throw new ApiError(
          429,
          "Invalid OTP. Maximum verification attempts exceeded; regenerate a new OTP.",
          "OTP_MAX_ATTEMPTS_EXCEEDED"
        );
      }

      throw new ApiError(400, "Invalid OTP code.", "INVALID_OTP");
    }
  }

  return {
    async assignVolunteer(params: {
      ngoUserId: string;
      offerId: string;
      volunteerId: string;
    }): Promise<{ rescue: PublicFoodRescue }> {
      assertDatabaseReady();

      const ngo = await requireVerifiedNgo(params.ngoUserId);
      const offer = await repo.findOfferById(params.offerId);

      if (!offer || offer.ngoId !== ngo.id) {
        throw new ApiError(404, "Accepted offer not found.", "OFFER_NOT_FOUND");
      }

      if (offer.status !== "accepted") {
        throw new ApiError(
          409,
          "Only an accepted offer can be assigned a volunteer.",
          "OFFER_NOT_ACCEPTED"
        );
      }

      const existingRescue = await repo.findActiveOrDeliveredRescueByOfferId(
        offer.id
      );
      if (existingRescue) {
        throw new ApiError(
          409,
          "An active or completed rescue already exists for this offer.",
          "RESCUE_ALREADY_EXISTS"
        );
      }

      const listing = await repo.findListingById(offer.listingId);
      if (!listing || listing.status !== "reserved") {
        throw new ApiError(
          409,
          "Associated food listing must be in reserved status.",
          "LISTING_NOT_RESERVED"
        );
      }

      await validateAssignableVolunteer(params.volunteerId);

      const now = nowProvider();
      const rescueId = new mongoose.Types.ObjectId().toString();
      const pickupOtpCreated = otpService.createOtpState({
        purpose: "pickup",
        rescueScopeId: rescueId,
        now,
      });
      const deliveryOtpCreated = otpService.createOtpState({
        purpose: "delivery",
        rescueScopeId: rescueId,
        now,
      });

      const rescue = await repo.createRescue({
        id: rescueId,
        listingId: listing.id,
        offerId: offer.id,
        donorId: listing.donorId,
        ngoId: ngo.id,
        ngoUserId: params.ngoUserId,
        volunteerId: params.volunteerId,
        assignedBy: params.ngoUserId,
        assignedAt: now,
        pickupOtp: pickupOtpCreated.state,
        deliveryOtp: deliveryOtpCreated.state,
        auditTrail: [
          {
            eventType: "rescue_assigned",
            actorId: params.ngoUserId,
            timestamp: now,
            metadata: {
              volunteerId: params.volunteerId,
              offerId: offer.id,
            },
          },
          {
            eventType: "pickup_otp_generated",
            actorId: params.ngoUserId,
            timestamp: now,
          },
          {
            eventType: "delivery_otp_generated",
            actorId: params.ngoUserId,
            timestamp: now,
          },
        ],
      });

      await notificationService.notifyRescueAssigned({
        volunteerId: rescue.volunteerId,
        rescueId: rescue.id,
        assignmentMarker: rescue.assignedAt.toISOString(),
      });

      return { rescue };
    },

    async reassignVolunteer(params: {
      ngoUserId: string;
      rescueId: string;
      volunteerId: string;
    }): Promise<{ rescue: PublicFoodRescue }> {
      assertDatabaseReady();

      const ngo = await requireVerifiedNgo(params.ngoUserId);
      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue || rescue.ngoId !== ngo.id) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      if (rescue.status !== "assigned" || rescue.pickupOtp.verifiedAt !== null) {
        throw new ApiError(
          409,
          "Volunteer can only be reassigned before pickup verification.",
          "REASSIGNMENT_NOT_ALLOWED"
        );
      }

      await validateAssignableVolunteer(params.volunteerId);

      const previousVolunteerId = rescue.volunteerId;
      const updated = await repo.reassignVolunteer({
        rescueId: rescue.id,
        ngoId: ngo.id,
        newVolunteerId: params.volunteerId,
        actorId: params.ngoUserId,
        previousVolunteerId,
        now: nowProvider(),
      });

      if (!updated) {
        throw new ApiError(
          409,
          "Rescue state changed concurrently and could not be reassigned.",
          "REASSIGNMENT_NOT_ALLOWED"
        );
      }

      const marker = updated.updatedAt.toISOString();
      if (previousVolunteerId !== params.volunteerId) {
        await notificationService.notifyRescueReassigned({
          previousVolunteerId,
          rescueId: updated.id,
          reassignmentMarker: marker,
        });
      }
      await notificationService.notifyRescueAssigned({
        volunteerId: updated.volunteerId,
        rescueId: updated.id,
        assignmentMarker: marker,
      });

      return { rescue: updated };
    },

    async listNgoRescues(params: {
      ngoUserId: string;
      query: ListRescuesQuery;
    }): Promise<{ rescues: PublicFoodRescue[]; pagination: PaginationMeta }> {
      assertDatabaseReady();

      const ngo = await requireVerifiedNgo(params.ngoUserId);
      const { items, total } = await repo.findManyForActor({
        actorField: "ngoId",
        actorId: ngo.id,
        status: params.query.status,
        page: params.query.page,
        limit: params.query.limit,
      });

      return {
        rescues: items,
        pagination: {
          page: params.query.page,
          limit: params.query.limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / params.query.limit),
        },
      };
    },

    async listVolunteerRescues(params: {
      volunteerId: string;
      query: ListRescuesQuery;
    }): Promise<{ rescues: PublicFoodRescue[]; pagination: PaginationMeta }> {
      assertDatabaseReady();

      const { items, total } = await repo.findManyForActor({
        actorField: "volunteerId",
        actorId: params.volunteerId,
        status: params.query.status,
        page: params.query.page,
        limit: params.query.limit,
      });

      return {
        rescues: items,
        pagination: {
          page: params.query.page,
          limit: params.query.limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / params.query.limit),
        },
      };
    },

    async listDonorRescues(params: {
      donorId: string;
      query: ListRescuesQuery;
    }): Promise<{ rescues: PublicFoodRescue[]; pagination: PaginationMeta }> {
      assertDatabaseReady();

      const { items, total } = await repo.findManyForActor({
        actorField: "donorId",
        actorId: params.donorId,
        status: params.query.status,
        page: params.query.page,
        limit: params.query.limit,
      });

      return {
        rescues: items,
        pagination: {
          page: params.query.page,
          limit: params.query.limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / params.query.limit),
        },
      };
    },

    async getRescueDetailsForParticipant(params: {
      actorId: string;
      rescueId: string;
    }): Promise<ParticipantRescueDetailsResult> {
      assertDatabaseReady();

      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      const isParticipant =
        rescue.donorId === params.actorId ||
        rescue.ngoUserId === params.actorId ||
        rescue.volunteerId === params.actorId;

      if (!isParticipant) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      const [listingDoc, ngoDoc] = await Promise.all([
        repo.findListingById(rescue.listingId),
        ngoRepo.findById(rescue.ngoId),
      ]);

      return {
        rescue: toPublicFoodRescue(rescue, otpService.maxAttempts),
        listing: listingDoc
          ? toRescueParticipantListingSummary(listingDoc)
          : null,
        ngo: ngoDoc
          ? toRescueParticipantNgoSummary(stripInternalReviewFields(ngoDoc))
          : null,
      };
    },

    async getPickupOtpForDonor(params: {
      donorId: string;
      rescueId: string;
    }): Promise<{
      rescueId: string;
      otp: string;
      expiresAt: Date;
      attemptsRemaining: number;
      deliveryChannel: "in_app_authorized_prototype";
    }> {
      assertDatabaseReady();

      if (isProductionProvider()) {
        throw new ApiError(
          403,
          "Direct OTP retrieval is disabled in production; integrate an external delivery channel.",
          "OTP_DIRECT_RETRIEVAL_DISABLED_IN_PRODUCTION"
        );
      }

      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue || rescue.donorId !== params.donorId) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      if (rescue.status !== "assigned") {
        throw new ApiError(
          409,
          "Pickup OTP is only available while rescue is awaiting pickup.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const now = nowProvider();
      if (
        !rescue.pickupOtp.encrypted ||
        !rescue.pickupOtp.expiresAt ||
        rescue.pickupOtp.expiresAt.getTime() <= now.getTime() ||
        rescue.pickupOtp.attempts >= otpService.maxAttempts
      ) {
        throw new ApiError(
          400,
          "Active pickup OTP is expired or locked; regenerate a new OTP.",
          "OTP_REGENERATION_REQUIRED"
        );
      }

      const otp = otpService.decryptOtp(rescue.pickupOtp.encrypted);
      return {
        rescueId: rescue.id,
        otp,
        expiresAt: rescue.pickupOtp.expiresAt,
        attemptsRemaining: Math.max(
          0,
          otpService.maxAttempts - rescue.pickupOtp.attempts
        ),
        deliveryChannel: "in_app_authorized_prototype",
      };
    },

    async regeneratePickupOtpForDonor(params: {
      donorId: string;
      rescueId: string;
    }): Promise<{ rescueId: string; expiresAt: Date }> {
      assertDatabaseReady();

      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue || rescue.donorId !== params.donorId) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      if (rescue.status !== "assigned") {
        throw new ApiError(
          409,
          "Pickup OTP can only be regenerated before pickup verification.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const now = nowProvider();
      if (
        rescue.pickupOtp.lastGeneratedAt &&
        now.getTime() - rescue.pickupOtp.lastGeneratedAt.getTime() <
          otpService.regenerationCooldownSeconds * 1000
      ) {
        throw new ApiError(
          429,
          "Please wait before regenerating the pickup OTP.",
          "OTP_COOLDOWN_ACTIVE"
        );
      }

      const created = otpService.createOtpState({
        purpose: "pickup",
        rescueScopeId: rescue.id,
        now,
      });

      const updated = await repo.regenerateOtp({
        rescueId: rescue.id,
        purpose: "pickup",
        expectedStatus: "assigned",
        newOtpState: created.state,
        actorId: params.donorId,
        now,
      });

      if (!updated) {
        throw new ApiError(
          409,
          "Pickup OTP could not be regenerated in the current rescue state.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      return {
        rescueId: updated.id,
        expiresAt: created.state.expiresAt!,
      };
    },

    async getDeliveryOtpForNgo(params: {
      ngoUserId: string;
      rescueId: string;
    }): Promise<{
      rescueId: string;
      otp: string;
      expiresAt: Date;
      attemptsRemaining: number;
      deliveryChannel: "in_app_authorized_prototype";
    }> {
      assertDatabaseReady();

      if (isProductionProvider()) {
        throw new ApiError(
          403,
          "Direct OTP retrieval is disabled in production; integrate an external delivery channel.",
          "OTP_DIRECT_RETRIEVAL_DISABLED_IN_PRODUCTION"
        );
      }

      const ngo = await requireVerifiedNgo(params.ngoUserId);
      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue || rescue.ngoId !== ngo.id) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      if (rescue.status !== "assigned" && rescue.status !== "in_transit") {
        throw new ApiError(
          409,
          "Delivery OTP is only available prior to delivery completion.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const now = nowProvider();
      if (
        !rescue.deliveryOtp.encrypted ||
        !rescue.deliveryOtp.expiresAt ||
        rescue.deliveryOtp.expiresAt.getTime() <= now.getTime() ||
        rescue.deliveryOtp.attempts >= otpService.maxAttempts
      ) {
        throw new ApiError(
          400,
          "Active delivery OTP is expired or locked; regenerate a new OTP.",
          "OTP_REGENERATION_REQUIRED"
        );
      }

      const otp = otpService.decryptOtp(rescue.deliveryOtp.encrypted);
      return {
        rescueId: rescue.id,
        otp,
        expiresAt: rescue.deliveryOtp.expiresAt,
        attemptsRemaining: Math.max(
          0,
          otpService.maxAttempts - rescue.deliveryOtp.attempts
        ),
        deliveryChannel: "in_app_authorized_prototype",
      };
    },

    async regenerateDeliveryOtpForNgo(params: {
      ngoUserId: string;
      rescueId: string;
    }): Promise<{ rescueId: string; expiresAt: Date }> {
      assertDatabaseReady();

      const ngo = await requireVerifiedNgo(params.ngoUserId);
      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue || rescue.ngoId !== ngo.id) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      if (rescue.status !== "assigned" && rescue.status !== "in_transit") {
        throw new ApiError(
          409,
          "Delivery OTP can only be regenerated prior to delivery completion.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const now = nowProvider();
      if (
        rescue.deliveryOtp.lastGeneratedAt &&
        now.getTime() - rescue.deliveryOtp.lastGeneratedAt.getTime() <
          otpService.regenerationCooldownSeconds * 1000
      ) {
        throw new ApiError(
          429,
          "Please wait before regenerating the delivery OTP.",
          "OTP_COOLDOWN_ACTIVE"
        );
      }

      const created = otpService.createOtpState({
        purpose: "delivery",
        rescueScopeId: rescue.id,
        now,
      });

      const updated = await repo.regenerateOtp({
        rescueId: rescue.id,
        purpose: "delivery",
        expectedStatus: ["assigned", "in_transit"],
        newOtpState: created.state,
        actorId: params.ngoUserId,
        now,
      });

      if (!updated) {
        throw new ApiError(
          409,
          "Delivery OTP could not be regenerated in the current rescue state.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      return {
        rescueId: updated.id,
        expiresAt: created.state.expiresAt!,
      };
    },

    async verifyPickupOtp(params: {
      volunteerId: string;
      rescueId: string;
      otp: string;
    }): Promise<{ rescue: PublicFoodRescue }> {
      assertDatabaseReady();

      const volunteer = await repo.findUserById(params.volunteerId);
      if (!volunteer || volunteer.accountStatus !== "active") {
        throw new ApiError(
          403,
          "Volunteer account is not active.",
          "ACCOUNT_SUSPENDED"
        );
      }

      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      if (rescue.volunteerId !== params.volunteerId) {
        throw new ApiError(
          403,
          "Only the assigned volunteer can verify pickup.",
          "FORBIDDEN"
        );
      }

      if (rescue.status !== "assigned") {
        throw new ApiError(
          409,
          `Cannot verify pickup for rescue in '${rescue.status}' status.`,
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const now = nowProvider();
      await verifyOtpOrThrow({
        rescue,
        purpose: "pickup",
        submittedOtp: params.otp,
        actorId: params.volunteerId,
        now,
      });

      const completed = await repo.completePickupVerification({
        rescueId: rescue.id,
        volunteerId: params.volunteerId,
        now,
      });

      if (!completed) {
        throw new ApiError(
          409,
          "Pickup verification already completed or rescue state changed.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      await notificationService.notifyPickupVerified({
        donorId: completed.donorId,
        ngoUserId: completed.ngoUserId,
        rescueId: completed.id,
      });

      return { rescue: completed };
    },

    async verifyDeliveryOtp(params: {
      ngoUserId: string;
      rescueId: string;
      otp: string;
    }): Promise<{ rescue: PublicFoodRescue; listing: FoodListing }> {
      assertDatabaseReady();

      const ngo = await requireVerifiedNgo(params.ngoUserId);
      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      if (rescue.ngoId !== ngo.id) {
        throw new ApiError(
          403,
          "Only the receiving NGO can verify delivery.",
          "FORBIDDEN"
        );
      }

      if (rescue.status !== "in_transit") {
        throw new ApiError(
          409,
          `Cannot verify delivery for rescue in '${rescue.status}' status.`,
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const now = nowProvider();
      await verifyOtpOrThrow({
        rescue,
        purpose: "delivery",
        submittedOtp: params.otp,
        actorId: params.ngoUserId,
        now,
      });

      const result = await repo.completeDeliveryVerification({
        rescueId: rescue.id,
        ngoId: ngo.id,
        listingId: rescue.listingId,
        actorId: params.ngoUserId,
        now,
      });

      await notificationService.notifyDeliveryCompleted({
        donorId: result.rescue.donorId,
        volunteerId: result.rescue.volunteerId,
        rescueId: result.rescue.id,
      });

      return result;
    },

    async attachPickupProof(params: {
      volunteerId: string;
      cognitoSub: string;
      rescueId: string;
      objectKey: string;
    }): Promise<{ rescue: PublicFoodRescue }> {
      assertDatabaseReady();

      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue || rescue.volunteerId !== params.volunteerId) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      if (rescue.status !== "assigned" && rescue.status !== "in_transit") {
        throw new ApiError(
          409,
          "Cannot attach pickup proof after delivery or cancellation.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const verified = await storageService.verifyRescueProofImageObject({
        cognitoSub: params.cognitoSub,
        objectKey: params.objectKey,
      });

      const updated = await repo.attachProofImage({
        rescueId: rescue.id,
        proofField: "pickupProof",
        proof: { ...verified, uploadedBy: params.volunteerId },
        eventType: "pickup_proof_attached",
        actorId: params.volunteerId,
        now: nowProvider(),
      });

      if (!updated) {
        throw new ApiError(
          409,
          "Unable to attach pickup proof in current rescue state.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      return { rescue: updated };
    },

    async attachDeliveryProof(params: {
      actorId: string;
      cognitoSub: string;
      rescueId: string;
      objectKey: string;
    }): Promise<{ rescue: PublicFoodRescue }> {
      assertDatabaseReady();

      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      const isAuthorizedUploader =
        rescue.volunteerId === params.actorId ||
        rescue.ngoUserId === params.actorId;
      if (!isAuthorizedUploader) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      if (rescue.status !== "assigned" && rescue.status !== "in_transit") {
        throw new ApiError(
          409,
          "Cannot attach delivery proof after delivery or cancellation.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const verified = await storageService.verifyRescueProofImageObject({
        cognitoSub: params.cognitoSub,
        objectKey: params.objectKey,
      });

      const updated = await repo.attachProofImage({
        rescueId: rescue.id,
        proofField: "deliveryProof",
        proof: { ...verified, uploadedBy: params.actorId },
        eventType: "delivery_proof_attached",
        actorId: params.actorId,
        now: nowProvider(),
      });

      if (!updated) {
        throw new ApiError(
          409,
          "Unable to attach delivery proof in current rescue state.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      return { rescue: updated };
    },

    async getProofReadUrls(params: {
      actorId: string;
      rescueId: string;
    }): Promise<{
      rescueId: string;
      pickupProof: PresignedDownloadItem | null;
      deliveryProof: PresignedDownloadItem | null;
    }> {
      assertDatabaseReady();

      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      const isParticipant =
        rescue.donorId === params.actorId ||
        rescue.ngoUserId === params.actorId ||
        rescue.volunteerId === params.actorId;
      if (!isParticipant) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      const [pickupSigned, deliverySigned] = await Promise.all([
        rescue.pickupProof
          ? storageService.createPresignedReadUrl(rescue.pickupProof.objectKey)
          : Promise.resolve(null),
        rescue.deliveryProof
          ? storageService.createPresignedReadUrl(
              rescue.deliveryProof.objectKey
            )
          : Promise.resolve(null),
      ]);

      return {
        rescueId: rescue.id,
        pickupProof:
          rescue.pickupProof && pickupSigned
            ? {
                objectKey: rescue.pickupProof.objectKey,
                contentType: rescue.pickupProof.contentType,
                size: rescue.pickupProof.size,
                uploadedAt: rescue.pickupProof.uploadedAt,
                url: pickupSigned.url,
                expiresIn: pickupSigned.expiresIn,
              }
            : null,
        deliveryProof:
          rescue.deliveryProof && deliverySigned
            ? {
                objectKey: rescue.deliveryProof.objectKey,
                contentType: rescue.deliveryProof.contentType,
                size: rescue.deliveryProof.size,
                uploadedAt: rescue.deliveryProof.uploadedAt,
                url: deliverySigned.url,
                expiresIn: deliverySigned.expiresIn,
              }
            : null,
      };
    },

    async cancelRescue(params: {
      actorId: string;
      rescueId: string;
      reason: string;
    }): Promise<{ rescue: PublicFoodRescue; listing: FoodListing }> {
      assertDatabaseReady();

      const rescue = await repo.findRescueById(params.rescueId);
      if (!rescue) {
        throw new ApiError(404, "Rescue not found.", "RESCUE_NOT_FOUND");
      }

      const canCancel =
        rescue.ngoUserId === params.actorId || rescue.donorId === params.actorId;
      if (!canCancel) {
        throw new ApiError(
          403,
          "Only the donor or receiving NGO can cancel this rescue.",
          "FORBIDDEN"
        );
      }

      if (rescue.status === "delivered") {
        throw new ApiError(
          409,
          "Completed deliveries cannot be cancelled.",
          "INVALID_RESCUE_TRANSITION"
        );
      }
      if (rescue.status === "cancelled") {
        throw new ApiError(
          409,
          "Rescue is already cancelled.",
          "INVALID_RESCUE_TRANSITION"
        );
      }

      const result = await repo.cancelRescueAndListing({
        rescueId: rescue.id,
        listingId: rescue.listingId,
        actorId: params.actorId,
        reason: params.reason,
        now: nowProvider(),
      });

      await notificationService.notifyRescueCancelled({
        participantIds: [
          result.rescue.donorId,
          result.rescue.ngoUserId,
          result.rescue.volunteerId,
        ],
        actorId: params.actorId,
        rescueId: result.rescue.id,
      });

      return result;
    },
  };
}

export const pickupService = createPickupService();
