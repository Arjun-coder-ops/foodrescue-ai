import mongoose from "mongoose";
import { isDatabaseConnected } from "../../config/database.js";
import {
  FoodListingModel,
  toPublicFoodListing,
} from "../listings/listing.model.js";
import type { FoodListing, ListingStatus } from "../listings/listing.types.js";
import { FoodOfferModel, toPublicFoodOffer } from "./matching.model.js";
import { computeSafeTimeFeasibility } from "./matching.service.js";
import { MATCHING_CONFIG, type FoodOffer } from "./matching.types.js";
import { NgoModel } from "../ngos/ngo.model.js";
import {
  defaultNotificationService,
  type NotificationService,
} from "../notifications/notification.service.js";

export interface EscalationLogger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export interface EscalationRepository {
  findExpiredAvailableListings(params: {
    now: Date;
    limit: number;
  }): Promise<FoodListing[]>;
  expireListingAndOpenOffers(params: {
    listingId: string;
    now: Date;
  }): Promise<{ listingExpired: boolean; offersExpiredCount: number }>;
  findTimedOutPendingOffers(params: {
    now: Date;
    limit: number;
  }): Promise<FoodOffer[]>;
  expirePendingOfferIfTimedOut(params: {
    offerId: string;
    now: Date;
  }): Promise<FoodOffer | null>;
  findListingIdsAwaitingActivation(params: {
    limit: number;
  }): Promise<string[]>;
  findListingById(listingId: string): Promise<FoodListing | null>;
  closeRemainingOffersForUnavailableListing(params: {
    listingId: string;
    targetStatus: "expired" | "cancelled";
    now: Date;
  }): Promise<number>;
  findPendingOfferForListing(listingId: string): Promise<FoodOffer | null>;
  findNextQueuedOfferForListing(listingId: string): Promise<FoodOffer | null>;
  expireQueuedOffer(params: {
    offerId: string;
    now: Date;
  }): Promise<FoodOffer | null>;
  activateQueuedOfferIfAvailable(params: {
    listingId: string;
    offerId: string;
    now: Date;
    expiresAt: Date;
  }): Promise<FoodOffer | null>;
}

export interface EscalationCycleSummary {
  skipped: boolean;
  expiredListings: number;
  expiredOffers: number;
  activatedOffers: number;
  cancelledOffersForUnavailableListings: number;
  exhaustedListings: number;
}

export type ListingEscalationResult =
  | { outcome: "activated"; offer: FoodOffer }
  | { outcome: "already_has_pending_offer"; offer: FoodOffer }
  | { outcome: "listing_not_found" }
  | { outcome: "listing_unavailable"; listingStatus: ListingStatus }
  | { outcome: "listing_safe_window_expired" }
  | { outcome: "no_queued_candidates" };

export interface EscalationServiceDependencies {
  checkDatabaseReady?: () => boolean;
  repository?: EscalationRepository;
  notificationService?: NotificationService;
  resolveNgoUserId?: (ngoId: string) => Promise<string | null>;
  nowProvider?: () => Date;
  batchSize?: number;
  responseWindowMinutes?: number;
  logger?: EscalationLogger;
}

const DEFAULT_BATCH_SIZE = 50;

const defaultLogger: EscalationLogger = {
  info: (msg) => console.info(msg),
  warn: (msg) => console.warn(msg),
  error: (msg) => console.error(msg),
};

function isMongoDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  return (error as { code?: unknown }).code === 11000;
}

export const mongoEscalationRepository: EscalationRepository = {
  async findExpiredAvailableListings({
    now,
    limit,
  }): Promise<FoodListing[]> {
    const docs = await FoodListingModel.find({
      status: "available",
      safeUntil: { $lte: now },
    })
      .sort({ safeUntil: 1 })
      .limit(limit)
      .exec();

    return docs.map(toPublicFoodListing);
  },

  async expireListingAndOpenOffers({
    listingId,
    now,
  }): Promise<{ listingExpired: boolean; offersExpiredCount: number }> {
    const listingObjectId = new mongoose.Types.ObjectId(listingId);

    const expiredListing = await FoodListingModel.findOneAndUpdate(
      {
        _id: listingObjectId,
        status: "available",
        safeUntil: { $lte: now },
      },
      { $set: { status: "expired" } },
      { new: true }
    ).exec();

    const offerUpdate = await FoodOfferModel.updateMany(
      {
        listingId: listingObjectId,
        status: { $in: ["pending", "queued"] },
      },
      { $set: { status: "expired", respondedAt: now } }
    ).exec();

    return {
      listingExpired: Boolean(expiredListing),
      offersExpiredCount: offerUpdate.modifiedCount ?? 0,
    };
  },

  async findTimedOutPendingOffers({ now, limit }): Promise<FoodOffer[]> {
    const docs = await FoodOfferModel.find({
      status: "pending",
      expiresAt: { $lte: now },
    })
      .sort({ expiresAt: 1 })
      .limit(limit)
      .exec();

    return docs.map(toPublicFoodOffer);
  },

  async expirePendingOfferIfTimedOut({
    offerId,
    now,
  }): Promise<FoodOffer | null> {
    const doc = await FoodOfferModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(offerId),
        status: "pending",
        expiresAt: { $lte: now },
      },
      { $set: { status: "expired", respondedAt: now } },
      { new: true }
    ).exec();

    return doc ? toPublicFoodOffer(doc) : null;
  },

  async findListingIdsAwaitingActivation({ limit }): Promise<string[]> {
    const rows = await FoodOfferModel.aggregate<{ _id: mongoose.Types.ObjectId }>([
      {
        $match: {
          status: { $in: ["pending", "queued"] },
        },
      },
      {
        $group: {
          _id: "$listingId",
          pendingCount: {
            $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
          },
          queuedCount: {
            $sum: { $cond: [{ $eq: ["$status", "queued"] }, 1, 0] },
          },
        },
      },
      {
        $match: {
          pendingCount: 0,
          queuedCount: { $gt: 0 },
        },
      },
      { $limit: limit },
    ]).exec();

    return rows.map((row) => String(row._id));
  },

  async findListingById(listingId: string): Promise<FoodListing | null> {
    const doc = await FoodListingModel.findById(listingId).exec();
    return doc ? toPublicFoodListing(doc) : null;
  },

  async closeRemainingOffersForUnavailableListing({
    listingId,
    targetStatus,
    now,
  }): Promise<number> {
    const result = await FoodOfferModel.updateMany(
      {
        listingId: new mongoose.Types.ObjectId(listingId),
        status: { $in: ["pending", "queued"] },
      },
      { $set: { status: targetStatus, respondedAt: now } }
    ).exec();

    return result.modifiedCount ?? 0;
  },

  async findPendingOfferForListing(
    listingId: string
  ): Promise<FoodOffer | null> {
    const doc = await FoodOfferModel.findOne({
      listingId: new mongoose.Types.ObjectId(listingId),
      status: "pending",
    }).exec();

    return doc ? toPublicFoodOffer(doc) : null;
  },

  async findNextQueuedOfferForListing(
    listingId: string
  ): Promise<FoodOffer | null> {
    const doc = await FoodOfferModel.findOne({
      listingId: new mongoose.Types.ObjectId(listingId),
      status: "queued",
    })
      .sort({ rank: 1, createdAt: 1 })
      .exec();

    return doc ? toPublicFoodOffer(doc) : null;
  },

  async expireQueuedOffer({ offerId, now }): Promise<FoodOffer | null> {
    const doc = await FoodOfferModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(offerId),
        status: "queued",
      },
      { $set: { status: "expired", respondedAt: now } },
      { new: true }
    ).exec();

    return doc ? toPublicFoodOffer(doc) : null;
  },

  async activateQueuedOfferIfAvailable({
    listingId,
    offerId,
    now,
    expiresAt,
  }): Promise<FoodOffer | null> {
    const listingObjectId = new mongoose.Types.ObjectId(listingId);

    const availableListing = await FoodListingModel.findOne({
      _id: listingObjectId,
      status: "available",
      safeUntil: { $gt: now },
    }).exec();

    if (!availableListing) {
      return null;
    }

    try {
      const activated = await FoodOfferModel.findOneAndUpdate(
        {
          _id: new mongoose.Types.ObjectId(offerId),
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
        return null;
      }
      throw error;
    }
  },
};

async function defaultResolveNgoUserId(ngoId: string): Promise<string | null> {
  if (!isDatabaseConnected() || !mongoose.Types.ObjectId.isValid(ngoId)) {
    return null;
  }
  const ngo = await NgoModel.findById(ngoId).select({ userId: 1 }).lean().exec();
  return ngo?.userId ? String(ngo.userId) : null;
}

export function createEscalationService(
  deps: EscalationServiceDependencies = {}
) {
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const repo = deps.repository ?? mongoEscalationRepository;
  const notificationService =
    deps.notificationService ?? defaultNotificationService;
  const resolveNgoUserId =
    deps.resolveNgoUserId ?? defaultResolveNgoUserId;
  const nowProvider = deps.nowProvider ?? (() => new Date());
  const batchSize = deps.batchSize ?? DEFAULT_BATCH_SIZE;
  const responseWindowMinutes =
    deps.responseWindowMinutes ??
    MATCHING_CONFIG.DEFAULT_OFFER_RESPONSE_WINDOW_MINUTES;
  const logger = deps.logger ?? defaultLogger;

  function logEvent(
    level: "info" | "warn" | "error",
    event: string,
    payload: Record<string, unknown>
  ): void {
    logger[level](
      JSON.stringify({
        module: "escalation",
        event,
        ...payload,
      })
    );
  }

  async function escalateListingWithTime(
    listingId: string,
    now: Date,
    summary?: EscalationCycleSummary
  ): Promise<ListingEscalationResult> {
    const listing = await repo.findListingById(listingId);
    if (!listing) {
      return { outcome: "listing_not_found" };
    }

    if (listing.status !== "available") {
      const targetStatus =
        listing.status === "expired" ? "expired" : "cancelled";
      const closedCount = await repo.closeRemainingOffersForUnavailableListing({
        listingId: listing.id,
        targetStatus,
        now,
      });
      if (summary) {
        if (targetStatus === "expired") {
          summary.expiredOffers += closedCount;
        } else {
          summary.cancelledOffersForUnavailableListings += closedCount;
        }
      }
      logEvent("info", "escalation_stopped_listing_unavailable", {
        listingId: listing.id,
        listingStatus: listing.status,
        closedOffersCount: closedCount,
      });
      return { outcome: "listing_unavailable", listingStatus: listing.status };
    }

    if (listing.safeUntil.getTime() <= now.getTime()) {
      const expired = await repo.expireListingAndOpenOffers({
        listingId: listing.id,
        now,
      });
      if (expired.listingExpired) {
        await notificationService.notifyListingExpired({
          donorId: listing.donorId,
          listingId: listing.id,
          foodName: listing.foodName,
        });
      }
      if (summary) {
        if (expired.listingExpired) summary.expiredListings += 1;
        summary.expiredOffers += expired.offersExpiredCount;
      }
      logEvent("info", "listing_safe_window_expired", {
        listingId: listing.id,
        offersExpiredCount: expired.offersExpiredCount,
      });
      return { outcome: "listing_safe_window_expired" };
    }

    const existingPending = await repo.findPendingOfferForListing(listing.id);
    if (existingPending) {
      return {
        outcome: "already_has_pending_offer",
        offer: existingPending,
      };
    }

    while (true) {
      const nextQueued = await repo.findNextQueuedOfferForListing(listing.id);
      if (!nextQueued) {
        if (summary) {
          summary.exhaustedListings += 1;
        }
        logEvent("info", "no_queued_candidates_remaining", {
          listingId: listing.id,
        });
        return { outcome: "no_queued_candidates" };
      }

      const feasibility = computeSafeTimeFeasibility(
        listing.safeUntil,
        nextQueued.distanceKm,
        now.getTime()
      );

      if (!feasibility.feasible) {
        const expiredQueued = await repo.expireQueuedOffer({
          offerId: nextQueued.id,
          now,
        });
        if (expiredQueued && summary) {
          summary.expiredOffers += 1;
        }
        logEvent("info", "queued_offer_expired_insufficient_safe_time", {
          listingId: listing.id,
          offerId: nextQueued.id,
          ngoId: nextQueued.ngoId,
          rank: nextQueued.rank,
          remainingSafeMinutes: Math.max(
            0,
            Math.round(feasibility.remainingSafeMinutes)
          ),
          minimumSafeMinutes: Math.round(feasibility.minimumSafeMinutes),
        });
        continue;
      }

      const responseDeadlineMs =
        now.getTime() + responseWindowMinutes * 60_000;
      const expiresAt = new Date(
        Math.min(responseDeadlineMs, listing.safeUntil.getTime())
      );

      const activated = await repo.activateQueuedOfferIfAvailable({
        listingId: listing.id,
        offerId: nextQueued.id,
        now,
        expiresAt,
      });

      if (!activated) {
        const refreshedPending = await repo.findPendingOfferForListing(
          listing.id
        );
        if (refreshedPending) {
          return {
            outcome: "already_has_pending_offer",
            offer: refreshedPending,
          };
        }

        const refreshedListing = await repo.findListingById(listing.id);
        if (!refreshedListing || refreshedListing.status !== "available") {
          return {
            outcome: "listing_unavailable",
            listingStatus: refreshedListing?.status ?? "expired",
          };
        }

        if (refreshedListing.safeUntil.getTime() <= now.getTime()) {
          return { outcome: "listing_safe_window_expired" };
        }

        // Another caller raced on this queued row; re-check remaining queue
        continue;
      }

      if (summary) {
        summary.activatedOffers += 1;
      }
      const nextNgoUserId = await resolveNgoUserId(activated.ngoId);
      if (nextNgoUserId) {
        await notificationService.notifyNextNgoOfferActivated({
          ngoUserId: nextNgoUserId,
          offerId: activated.id,
          listingFoodName: listing.foodName,
        });
      }
      logEvent("info", "next_queued_offer_activated", {
        listingId: listing.id,
        offerId: activated.id,
        ngoId: activated.ngoId,
        rank: activated.rank,
        expiresAt: activated.expiresAt?.toISOString() ?? null,
      });
      return { outcome: "activated", offer: activated };
    }
  }

  return {
    async escalateListing(listingId: string): Promise<ListingEscalationResult> {
      if (!checkDatabaseReady()) {
        throw new Error("Database is not connected");
      }
      return escalateListingWithTime(listingId, nowProvider());
    },

    async runEscalationCycle(): Promise<EscalationCycleSummary> {
      const summary: EscalationCycleSummary = {
        skipped: false,
        expiredListings: 0,
        expiredOffers: 0,
        activatedOffers: 0,
        cancelledOffersForUnavailableListings: 0,
        exhaustedListings: 0,
      };

      if (!checkDatabaseReady()) {
        summary.skipped = true;
        return summary;
      }

      const now = nowProvider();
      const processedListings = new Set<string>();

      // 1. Expire available listings whose safeUntil deadline has elapsed
      const expiredListings = await repo.findExpiredAvailableListings({
        now,
        limit: batchSize,
      });

      for (const listing of expiredListings) {
        const res = await repo.expireListingAndOpenOffers({
          listingId: listing.id,
          now,
        });
        if (res.listingExpired) {
          summary.expiredListings += 1;
          await notificationService.notifyListingExpired({
            donorId: listing.donorId,
            listingId: listing.id,
            foodName: listing.foodName,
          });
        }
        summary.expiredOffers += res.offersExpiredCount;
        processedListings.add(listing.id);
        logEvent("info", "listing_safe_window_expired", {
          listingId: listing.id,
          offersExpiredCount: res.offersExpiredCount,
        });
      }

      // 2. Expire timed-out pending offers and activate next queued NGO
      const timedOutOffers = await repo.findTimedOutPendingOffers({
        now,
        limit: batchSize,
      });

      for (const offer of timedOutOffers) {
        const expiredOffer = await repo.expirePendingOfferIfTimedOut({
          offerId: offer.id,
          now,
        });
        if (!expiredOffer) {
          continue;
        }

        summary.expiredOffers += 1;
        const expiredNgoUserId = await resolveNgoUserId(expiredOffer.ngoId);
        if (expiredNgoUserId) {
          await notificationService.notifyOfferExpired({
            ngoUserId: expiredNgoUserId,
            offerId: expiredOffer.id,
          });
        }
        logEvent("info", "offer_expired_timeout", {
          listingId: expiredOffer.listingId,
          offerId: expiredOffer.id,
          ngoId: expiredOffer.ngoId,
          rank: expiredOffer.rank,
        });

        processedListings.add(expiredOffer.listingId);
        await escalateListingWithTime(expiredOffer.listingId, now, summary);
      }

      // 3. Activate next queued offer for listings with no pending offer (e.g., after rejection)
      const awaitingListingIds = await repo.findListingIdsAwaitingActivation({
        limit: batchSize,
      });

      for (const listingId of awaitingListingIds) {
        if (processedListings.has(listingId)) {
          continue;
        }
        processedListings.add(listingId);
        await escalateListingWithTime(listingId, now, summary);
      }

      return summary;
    },
  };
}

export const escalationService = createEscalationService();
