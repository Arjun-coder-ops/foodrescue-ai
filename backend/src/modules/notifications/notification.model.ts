import mongoose, {
  Schema,
  type HydratedDocument,
  type Model,
  type Types,
} from "mongoose";
import {
  NOTIFICATION_ENTITY_TYPES,
  NOTIFICATION_TYPES,
  type InternalNotification,
  type NotificationEntityType,
  type NotificationType,
  type PublicNotification,
} from "./notification.types.js";

export interface NotificationRecord {
  recipientId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityType: NotificationEntityType;
  relatedEntityId: Types.ObjectId;
  idempotencyKey: string;
  readAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NotificationDocument = HydratedDocument<NotificationRecord>;

const notificationSchema = new Schema<NotificationRecord>(
  {
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      required: true,
      enum: NOTIFICATION_TYPES,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 140,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 500,
    },
    relatedEntityType: {
      type: String,
      required: true,
      enum: NOTIFICATION_ENTITY_TYPES,
    },
    relatedEntityId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 256,
    },
    readAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "notifications",
  }
);

notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ idempotencyKey: 1 }, { unique: true });
notificationSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 0,
    partialFilterExpression: { expiresAt: { $type: "date" } },
  }
);

export function toPublicNotification(
  doc: NotificationDocument | InternalNotification
): PublicNotification {
  const isInternal = "id" in doc && typeof doc.id === "string";
  const id = isInternal ? doc.id : String((doc as NotificationDocument)._id);

  return {
    id,
    recipientId: String(doc.recipientId),
    type: doc.type,
    title: doc.title,
    message: doc.message,
    relatedEntityType: doc.relatedEntityType,
    relatedEntityId: String(doc.relatedEntityId),
    readAt: doc.readAt ?? null,
    expiresAt: doc.expiresAt ?? null,
    createdAt: doc.createdAt,
  };
}

export const NotificationModel: Model<NotificationRecord> =
  (mongoose.models.Notification as Model<NotificationRecord> | undefined) ??
  mongoose.model<NotificationRecord>("Notification", notificationSchema);
