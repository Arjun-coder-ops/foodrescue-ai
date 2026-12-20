export const NOTIFICATION_TYPES = [
  "food_offer_received",
  "food_offer_accepted",
  "food_offer_rejected",
  "food_offer_expired",
  "next_ngo_offer_activated",
  "food_listing_expired",
  "rescue_assigned",
  "rescue_reassigned",
  "pickup_verified",
  "delivery_completed",
  "rescue_cancelled",
  "ngo_verification_approved",
  "ngo_verification_rejected",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_ENTITY_TYPES = [
  "food_listing",
  "food_offer",
  "food_rescue",
  "ngo",
] as const;

export type NotificationEntityType =
  (typeof NOTIFICATION_ENTITY_TYPES)[number];

export interface PublicNotification {
  id: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityType: NotificationEntityType;
  relatedEntityId: string;
  readAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}

export interface InternalNotification extends PublicNotification {
  idempotencyKey: string;
  updatedAt: Date;
}

export interface CreateNotificationInput {
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityType: NotificationEntityType;
  relatedEntityId: string;
  idempotencyKey: string;
  expiresAt?: Date | null;
}

export interface ListNotificationsQuery {
  page: number;
  limit: number;
  unreadOnly: boolean;
}
