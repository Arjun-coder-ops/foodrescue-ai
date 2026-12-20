import mongoose from "mongoose";
import { isDatabaseConnected } from "../../config/database.js";
import { ApiError } from "../../utils/apiError.js";
import type { PaginationMeta } from "../listings/listing.types.js";
import {
  NotificationModel,
  toPublicNotification,
} from "./notification.model.js";
import type {
  CreateNotificationInput,
  ListNotificationsQuery,
  PublicNotification,
} from "./notification.types.js";

const DEFAULT_RETENTION_DAYS = 90;

export interface NotificationRepository {
  createIdempotent(input: CreateNotificationInput): Promise<{
    created: boolean;
    notification: PublicNotification;
  }>;
  findManyForRecipient(params: {
    recipientId: string;
    page: number;
    limit: number;
    unreadOnly: boolean;
  }): Promise<{ items: PublicNotification[]; total: number }>;
  countUnreadForRecipient(recipientId: string): Promise<number>;
  markOneAsRead(params: {
    notificationId: string;
    recipientId: string;
    now: Date;
  }): Promise<PublicNotification | null>;
  markAllAsRead(params: {
    recipientId: string;
    now: Date;
  }): Promise<number>;
}

function isMongoDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export const mongoNotificationRepository: NotificationRepository = {
  async createIdempotent(input: CreateNotificationInput) {
    if (!isDatabaseConnected()) {
      throw new ApiError(
        503,
        "Database is not connected for notification persistence.",
        "DATABASE_UNAVAILABLE"
      );
    }

    const recipientObjectId = new mongoose.Types.ObjectId(input.recipientId);
    const entityObjectId = new mongoose.Types.ObjectId(input.relatedEntityId);

    try {
      const existing = await NotificationModel.findOne({
        idempotencyKey: input.idempotencyKey,
      }).exec();
      if (existing) {
        return {
          created: false,
          notification: toPublicNotification(existing),
        };
      }

      const created = await NotificationModel.create({
        recipientId: recipientObjectId,
        type: input.type,
        title: input.title,
        message: input.message,
        relatedEntityType: input.relatedEntityType,
        relatedEntityId: entityObjectId,
        idempotencyKey: input.idempotencyKey,
        readAt: null,
        expiresAt: input.expiresAt ?? null,
      });

      return {
        created: true,
        notification: toPublicNotification(created),
      };
    } catch (error: unknown) {
      if (isMongoDuplicateKeyError(error)) {
        const existing = await NotificationModel.findOne({
          idempotencyKey: input.idempotencyKey,
        }).exec();
        if (existing) {
          return {
            created: false,
            notification: toPublicNotification(existing),
          };
        }
      }
      throw error;
    }
  },

  async findManyForRecipient({
    recipientId,
    page,
    limit,
    unreadOnly,
  }): Promise<{ items: PublicNotification[]; total: number }> {
    const recipientObjectId = new mongoose.Types.ObjectId(recipientId);
    const filter: Record<string, unknown> = { recipientId: recipientObjectId };
    if (unreadOnly) {
      filter.readAt = null;
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      NotificationModel.countDocuments(filter),
    ]);

    return {
      items: docs.map(toPublicNotification),
      total,
    };
  },

  async countUnreadForRecipient(recipientId: string): Promise<number> {
    return NotificationModel.countDocuments({
      recipientId: new mongoose.Types.ObjectId(recipientId),
      readAt: null,
    });
  },

  async markOneAsRead({
    notificationId,
    recipientId,
    now,
  }): Promise<PublicNotification | null> {
    if (
      !mongoose.Types.ObjectId.isValid(notificationId) ||
      !mongoose.Types.ObjectId.isValid(recipientId)
    ) {
      return null;
    }

    const filter = {
      _id: new mongoose.Types.ObjectId(notificationId),
      recipientId: new mongoose.Types.ObjectId(recipientId),
    };

    const updated = await NotificationModel.findOneAndUpdate(
      { ...filter, readAt: null },
      { $set: { readAt: now } },
      { new: true }
    ).exec();

    if (updated) {
      return toPublicNotification(updated);
    }

    const existing = await NotificationModel.findOne(filter).exec();
    return existing ? toPublicNotification(existing) : null;
  },

  async markAllAsRead({ recipientId, now }): Promise<number> {
    const result = await NotificationModel.updateMany(
      {
        recipientId: new mongoose.Types.ObjectId(recipientId),
        readAt: null,
      },
      { $set: { readAt: now } }
    ).exec();

    return result.modifiedCount ?? 0;
  },
};

export interface NotificationLogger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

const defaultLogger: NotificationLogger = {
  info: (msg) => console.info(msg),
  warn: (msg) => console.warn(msg),
  error: (msg) => console.error(msg),
};

export interface NotificationServiceDependencies {
  repository?: NotificationRepository;
  checkDatabaseReady?: () => boolean;
  nowProvider?: () => Date;
  retentionDays?: number;
  logger?: NotificationLogger;
}

export interface NotificationService {
  listMyNotifications(params: {
    recipientId: string;
    query: ListNotificationsQuery;
  }): Promise<{
    notifications: PublicNotification[];
    pagination: PaginationMeta;
  }>;
  getUnreadCount(recipientId: string): Promise<{ unreadCount: number }>;
  markAsRead(params: {
    recipientId: string;
    notificationId: string;
  }): Promise<PublicNotification>;
  markAllAsRead(recipientId: string): Promise<{ markedCount: number }>;

  // Domain lifecycle notification hooks (idempotent and failure-isolated)
  notifyOfferReceived(params: {
    ngoUserId: string;
    offerId: string;
    listingFoodName?: string;
  }): Promise<void>;
  notifyNextNgoOfferActivated(params: {
    ngoUserId: string;
    offerId: string;
    listingFoodName?: string;
  }): Promise<void>;
  notifyOfferAccepted(params: {
    donorId: string;
    offerId: string;
    ngoOrganizationName?: string;
  }): Promise<void>;
  notifyOfferRejected(params: {
    donorId: string;
    offerId: string;
    ngoOrganizationName?: string;
  }): Promise<void>;
  notifyOfferExpired(params: {
    ngoUserId: string;
    offerId: string;
  }): Promise<void>;
  notifyListingExpired(params: {
    donorId: string;
    listingId: string;
    foodName?: string;
  }): Promise<void>;
  notifyRescueAssigned(params: {
    volunteerId: string;
    rescueId: string;
    assignmentMarker: string;
  }): Promise<void>;
  notifyRescueReassigned(params: {
    previousVolunteerId: string;
    rescueId: string;
    reassignmentMarker: string;
  }): Promise<void>;
  notifyPickupVerified(params: {
    donorId: string;
    ngoUserId: string;
    rescueId: string;
  }): Promise<void>;
  notifyDeliveryCompleted(params: {
    donorId: string;
    volunteerId: string;
    rescueId: string;
  }): Promise<void>;
  notifyRescueCancelled(params: {
    participantIds: readonly string[];
    actorId: string;
    rescueId: string;
  }): Promise<void>;
  notifyNgoVerificationApproved(params: {
    ngoUserId: string;
    ngoId: string;
    organizationName: string;
    verificationMarker?: string;
  }): Promise<void>;
  notifyNgoVerificationRejected(params: {
    ngoUserId: string;
    ngoId: string;
    organizationName: string;
    rejectionMarker?: string;
  }): Promise<void>;
}

export function createNotificationService(
  deps: NotificationServiceDependencies = {}
): NotificationService {
  const repository = deps.repository ?? mongoNotificationRepository;
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const nowProvider = deps.nowProvider ?? (() => new Date());
  const retentionDays = deps.retentionDays ?? DEFAULT_RETENTION_DAYS;
  const logger = deps.logger ?? defaultLogger;

  function assertDatabaseReady(): void {
    if (!checkDatabaseReady()) {
      throw new ApiError(
        503,
        "Database service is currently unavailable.",
        "DATABASE_UNAVAILABLE"
      );
    }
  }

  function computeExpiresAt(): Date | null {
    if (retentionDays <= 0) return null;
    return new Date(nowProvider().getTime() + retentionDays * 86_400_000);
  }

  async function emitSafe(input: CreateNotificationInput): Promise<void> {
    try {
      const result = await repository.createIdempotent({
        ...input,
        expiresAt: input.expiresAt ?? computeExpiresAt(),
      });
      if (result.created) {
        logger.info(
          JSON.stringify({
            module: "notifications",
            event: "notification_created",
            type: input.type,
            relatedEntityType: input.relatedEntityType,
            relatedEntityId: input.relatedEntityId,
            recipientId: input.recipientId,
          })
        );
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Unknown notification error";
      logger.error(
        JSON.stringify({
          module: "notifications",
          event: "notification_delivery_failed",
          type: input.type,
          relatedEntityType: input.relatedEntityType,
          relatedEntityId: input.relatedEntityId,
          recipientId: input.recipientId,
          error: message,
        })
      );
    }
  }

  return {
    async listMyNotifications({ recipientId, query }) {
      assertDatabaseReady();
      const { items, total } = await repository.findManyForRecipient({
        recipientId,
        page: query.page,
        limit: query.limit,
        unreadOnly: query.unreadOnly,
      });

      return {
        notifications: items,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
        },
      };
    },

    async getUnreadCount(recipientId: string) {
      assertDatabaseReady();
      const unreadCount = await repository.countUnreadForRecipient(recipientId);
      return { unreadCount };
    },

    async markAsRead({ recipientId, notificationId }) {
      assertDatabaseReady();
      const updated = await repository.markOneAsRead({
        notificationId,
        recipientId,
        now: nowProvider(),
      });

      if (!updated) {
        throw new ApiError(
          404,
          "Notification not found.",
          "NOTIFICATION_NOT_FOUND"
        );
      }

      return updated;
    },

    async markAllAsRead(recipientId: string) {
      assertDatabaseReady();
      const markedCount = await repository.markAllAsRead({
        recipientId,
        now: nowProvider(),
      });
      return { markedCount };
    },

    async notifyOfferReceived({ ngoUserId, offerId, listingFoodName }) {
      const label = listingFoodName
        ? `for "${listingFoodName}"`
        : "for surplus food nearby";
      await emitSafe({
        recipientId: ngoUserId,
        type: "food_offer_received",
        title: "New Food Rescue Offer",
        message: `You have received a new rescue offer ${label}. Please respond before the offer deadline.`,
        relatedEntityType: "food_offer",
        relatedEntityId: offerId,
        idempotencyKey: `food_offer_received:${offerId}:${ngoUserId}`,
      });
    },

    async notifyNextNgoOfferActivated({
      ngoUserId,
      offerId,
      listingFoodName,
    }) {
      const label = listingFoodName
        ? `for "${listingFoodName}"`
        : "for surplus food nearby";
      await emitSafe({
        recipientId: ngoUserId,
        type: "next_ngo_offer_activated",
        title: "Escalated Food Rescue Offer Active",
        message: `A prioritized rescue offer ${label} has been escalated to your organization. Please review and respond promptly.`,
        relatedEntityType: "food_offer",
        relatedEntityId: offerId,
        idempotencyKey: `next_ngo_offer_activated:${offerId}:${ngoUserId}`,
      });
    },

    async notifyOfferAccepted({ donorId, offerId, ngoOrganizationName }) {
      const orgPart = ngoOrganizationName
        ? `${ngoOrganizationName} has accepted`
        : "A verified NGO has accepted";
      await emitSafe({
        recipientId: donorId,
        type: "food_offer_accepted",
        title: "Food Rescue Offer Accepted",
        message: `${orgPart} your surplus food listing. A volunteer will be assigned for pickup soon.`,
        relatedEntityType: "food_offer",
        relatedEntityId: offerId,
        idempotencyKey: `food_offer_accepted:${offerId}:${donorId}`,
      });
    },

    async notifyOfferRejected({ donorId, offerId, ngoOrganizationName }) {
      const orgPart = ngoOrganizationName
        ? `${ngoOrganizationName} could not accept`
        : "An NGO declined";
      await emitSafe({
        recipientId: donorId,
        type: "food_offer_rejected",
        title: "Food Rescue Offer Declined",
        message: `${orgPart} the current rescue offer. If eligible candidates remain, the next NGO will be notified automatically.`,
        relatedEntityType: "food_offer",
        relatedEntityId: offerId,
        idempotencyKey: `food_offer_rejected:${offerId}:${donorId}`,
      });
    },

    async notifyOfferExpired({ ngoUserId, offerId }) {
      await emitSafe({
        recipientId: ngoUserId,
        type: "food_offer_expired",
        title: "Food Rescue Offer Expired",
        message:
          "Your pending food rescue offer expired because the response window elapsed.",
        relatedEntityType: "food_offer",
        relatedEntityId: offerId,
        idempotencyKey: `food_offer_expired:${offerId}:${ngoUserId}`,
      });
    },

    async notifyListingExpired({ donorId, listingId, foodName }) {
      const label = foodName ? `"${foodName}"` : "your food listing";
      await emitSafe({
        recipientId: donorId,
        type: "food_listing_expired",
        title: "Food Listing Safe Window Expired",
        message: `Your surplus food listing ${label} reached its safe-until deadline before a rescue was confirmed.`,
        relatedEntityType: "food_listing",
        relatedEntityId: listingId,
        idempotencyKey: `food_listing_expired:${listingId}:${donorId}`,
      });
    },

    async notifyRescueAssigned({ volunteerId, rescueId, assignmentMarker }) {
      await emitSafe({
        recipientId: volunteerId,
        type: "rescue_assigned",
        title: "New Food Rescue Assignment",
        message:
          "You have been assigned to pick up and deliver a confirmed food rescue. Check the rescue details to begin.",
        relatedEntityType: "food_rescue",
        relatedEntityId: rescueId,
        idempotencyKey: `rescue_assigned:${rescueId}:${volunteerId}:${assignmentMarker}`,
      });
    },

    async notifyRescueReassigned({
      previousVolunteerId,
      rescueId,
      reassignmentMarker,
    }) {
      await emitSafe({
        recipientId: previousVolunteerId,
        type: "rescue_reassigned",
        title: "Rescue Assignment Reassigned",
        message:
          "Your assigned food rescue has been reassigned to another volunteer by the receiving NGO.",
        relatedEntityType: "food_rescue",
        relatedEntityId: rescueId,
        idempotencyKey: `rescue_reassigned:${rescueId}:${previousVolunteerId}:${reassignmentMarker}`,
      });
    },

    async notifyPickupVerified({ donorId, ngoUserId, rescueId }) {
      await Promise.all([
        emitSafe({
          recipientId: donorId,
          type: "pickup_verified",
          title: "Food Pickup Verified",
          message:
            "The volunteer has verified pickup of your surplus food and is now in transit to the NGO.",
          relatedEntityType: "food_rescue",
          relatedEntityId: rescueId,
          idempotencyKey: `pickup_verified:${rescueId}:donor:${donorId}`,
        }),
        emitSafe({
          recipientId: ngoUserId,
          type: "pickup_verified",
          title: "Rescue In Transit",
          message:
            "Food pickup has been verified at the donor location. The volunteer is on the way to your organization.",
          relatedEntityType: "food_rescue",
          relatedEntityId: rescueId,
          idempotencyKey: `pickup_verified:${rescueId}:ngo:${ngoUserId}`,
        }),
      ]);
    },

    async notifyDeliveryCompleted({ donorId, volunteerId, rescueId }) {
      await Promise.all([
        emitSafe({
          recipientId: donorId,
          type: "delivery_completed",
          title: "Food Rescue Completed",
          message:
            "Your food rescue delivery has been confirmed by the receiving NGO. Thank you for reducing food waste.",
          relatedEntityType: "food_rescue",
          relatedEntityId: rescueId,
          idempotencyKey: `delivery_completed:${rescueId}:donor:${donorId}`,
        }),
        emitSafe({
          recipientId: volunteerId,
          type: "delivery_completed",
          title: "Delivery Confirmed",
          message:
            "The receiving NGO confirmed your food rescue delivery. Your completed delivery has been recorded.",
          relatedEntityType: "food_rescue",
          relatedEntityId: rescueId,
          idempotencyKey: `delivery_completed:${rescueId}:volunteer:${volunteerId}`,
        }),
      ]);
    },

    async notifyRescueCancelled({ participantIds, actorId, rescueId }) {
      const uniqueTargets = Array.from(new Set(participantIds)).filter(
        (id) => id !== actorId
      );

      await Promise.all(
        uniqueTargets.map((recipientId) =>
          emitSafe({
            recipientId,
            type: "rescue_cancelled",
            title: "Food Rescue Cancelled",
            message:
              "A scheduled food rescue was cancelled before completion. View rescue details for updated status.",
            relatedEntityType: "food_rescue",
            relatedEntityId: rescueId,
            idempotencyKey: `rescue_cancelled:${rescueId}:${recipientId}`,
          })
        )
      );
    },

    async notifyNgoVerificationApproved({
      ngoUserId,
      ngoId,
      organizationName,
      verificationMarker,
    }) {
      const suffix = verificationMarker ? `:${verificationMarker}` : "";
      await emitSafe({
        recipientId: ngoUserId,
        type: "ngo_verification_approved",
        title: "NGO Verification Approved",
        message: `Your organization profile "${organizationName}" has been verified. You can now receive food rescue offers.`,
        relatedEntityType: "ngo",
        relatedEntityId: ngoId,
        idempotencyKey: `ngo_verification_approved:${ngoId}:${ngoUserId}${suffix}`,
      });
    },

    async notifyNgoVerificationRejected({
      ngoUserId,
      ngoId,
      organizationName,
      rejectionMarker,
    }) {
      const suffix = rejectionMarker ? `:${rejectionMarker}` : "";
      await emitSafe({
        recipientId: ngoUserId,
        type: "ngo_verification_rejected",
        title: "NGO Verification Not Approved",
        message: `Your organization verification request for "${organizationName}" was not approved. Please review your profile details and resubmit for review.`,
        relatedEntityType: "ngo",
        relatedEntityId: ngoId,
        idempotencyKey: `ngo_verification_rejected:${ngoId}:${ngoUserId}${suffix}`,
      });
    },
  };
}

export const defaultNotificationService: NotificationService =
  createNotificationService();
