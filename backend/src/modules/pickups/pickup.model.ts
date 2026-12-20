import mongoose, {
  Schema,
  type HydratedDocument,
  type Model,
  type Types,
} from "mongoose";
import { env } from "../../config/env.js";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  type AllowedImageMimeType,
} from "../uploads/upload.types.js";
import {
  RESCUE_AUDIT_EVENT_TYPES,
  RESCUE_STATUSES,
  type InternalFoodRescue,
  type OtpStoredState,
  type PublicFoodRescue,
  type RescueAuditEventType,
  type RescueStatus,
} from "./pickup.types.js";

export interface RescueProofRecord {
  objectKey: string;
  contentType: AllowedImageMimeType;
  size: number;
  uploadedAt: Date;
  uploadedBy: Types.ObjectId;
}

export interface RescueAuditEventRecord {
  eventType: RescueAuditEventType;
  actorId: Types.ObjectId;
  timestamp: Date;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface FoodRescueRecord {
  listingId: Types.ObjectId;
  offerId: Types.ObjectId;
  donorId: Types.ObjectId;
  ngoId: Types.ObjectId;
  ngoUserId: Types.ObjectId;
  volunteerId: Types.ObjectId;
  assignedBy: Types.ObjectId;
  assignedAt: Date;
  status: RescueStatus;
  pickupOtp: OtpStoredState;
  deliveryOtp: OtpStoredState;
  pickupProof: RescueProofRecord | null;
  deliveryProof: RescueProofRecord | null;
  cancelledAt: Date | null;
  cancelledBy: Types.ObjectId | null;
  cancellationReason: string | null;
  auditTrail: RescueAuditEventRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export type FoodRescueDocument = HydratedDocument<FoodRescueRecord>;

const otpStateSchema = new Schema<OtpStoredState>(
  {
    hash: { type: String, default: null },
    encrypted: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    attempts: { type: Number, required: true, default: 0, min: 0 },
    lastAttemptAt: { type: Date, default: null },
    lastGeneratedAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
  },
  { _id: false }
);

const proofImageSchema = new Schema<RescueProofRecord>(
  {
    objectKey: { type: String, required: true, trim: true, maxlength: 512 },
    contentType: {
      type: String,
      required: true,
      enum: ALLOWED_IMAGE_MIME_TYPES,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
      max: MAX_IMAGE_SIZE_BYTES,
    },
    uploadedAt: { type: Date, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { _id: false }
);

const auditEventSchema = new Schema<RescueAuditEventRecord>(
  {
    eventType: {
      type: String,
      required: true,
      enum: RESCUE_AUDIT_EVENT_TYPES,
    },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    timestamp: { type: Date, required: true },
    metadata: { type: Schema.Types.Mixed, required: false },
  },
  { _id: false }
);

const foodRescueSchema = new Schema<FoodRescueRecord>(
  {
    listingId: {
      type: Schema.Types.ObjectId,
      ref: "FoodListing",
      required: true,
    },
    offerId: {
      type: Schema.Types.ObjectId,
      ref: "FoodOffer",
      required: true,
    },
    donorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ngoId: {
      type: Schema.Types.ObjectId,
      ref: "Ngo",
      required: true,
    },
    ngoUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    volunteerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assignedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assignedAt: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: RESCUE_STATUSES,
      default: "assigned",
    },
    pickupOtp: {
      type: otpStateSchema,
      required: true,
    },
    deliveryOtp: {
      type: otpStateSchema,
      required: true,
    },
    pickupProof: {
      type: proofImageSchema,
      default: null,
    },
    deliveryProof: {
      type: proofImageSchema,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancelledBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    cancellationReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },
    auditTrail: {
      type: [auditEventSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "food_rescues",
  }
);

foodRescueSchema.index({ volunteerId: 1, createdAt: -1 });
foodRescueSchema.index({ ngoId: 1, createdAt: -1 });
foodRescueSchema.index({ donorId: 1, createdAt: -1 });
foodRescueSchema.index({ listingId: 1 });
foodRescueSchema.index({ status: 1, createdAt: -1 });
foodRescueSchema.index({ createdAt: -1 });
foodRescueSchema.index({ status: 1, "deliveryOtp.verifiedAt": -1 });
foodRescueSchema.index(
  { offerId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["assigned", "in_transit", "delivered"] },
    },
  }
);

export function toPublicFoodRescue(
  doc: FoodRescueDocument | InternalFoodRescue,
  maxAttempts: number = env.otp.maxAttempts
): PublicFoodRescue {
  const isInternal = "id" in doc && typeof doc.id === "string";

  const id = isInternal ? doc.id : String((doc as FoodRescueDocument)._id);
  const pickupOtp = doc.pickupOtp;
  const deliveryOtp = doc.deliveryOtp;

  return {
    id,
    listingId: String(doc.listingId),
    offerId: String(doc.offerId),
    donorId: String(doc.donorId),
    ngoId: String(doc.ngoId),
    ngoUserId: String(doc.ngoUserId),
    volunteerId: String(doc.volunteerId),
    assignedBy: String(doc.assignedBy),
    assignedAt: doc.assignedAt,
    status: doc.status,
    pickupOtpStatus: {
      generated: Boolean(pickupOtp.hash),
      expiresAt: pickupOtp.expiresAt ?? null,
      verifiedAt: pickupOtp.verifiedAt ?? null,
      attempts: pickupOtp.attempts,
      maxAttempts,
    },
    deliveryOtpStatus: {
      generated: Boolean(deliveryOtp.hash),
      expiresAt: deliveryOtp.expiresAt ?? null,
      verifiedAt: deliveryOtp.verifiedAt ?? null,
      attempts: deliveryOtp.attempts,
      maxAttempts,
    },
    pickupProof: doc.pickupProof
      ? {
          objectKey: doc.pickupProof.objectKey,
          contentType: doc.pickupProof.contentType,
          size: doc.pickupProof.size,
          uploadedAt: doc.pickupProof.uploadedAt,
          uploadedBy: String(doc.pickupProof.uploadedBy),
        }
      : null,
    deliveryProof: doc.deliveryProof
      ? {
          objectKey: doc.deliveryProof.objectKey,
          contentType: doc.deliveryProof.contentType,
          size: doc.deliveryProof.size,
          uploadedAt: doc.deliveryProof.uploadedAt,
          uploadedBy: String(doc.deliveryProof.uploadedBy),
        }
      : null,
    cancelledAt: doc.cancelledAt ?? null,
    cancelledBy: doc.cancelledBy ? String(doc.cancelledBy) : null,
    cancellationReason: doc.cancellationReason ?? null,
    auditTrail: doc.auditTrail.map((evt) => ({
      eventType: evt.eventType,
      actorId: String(evt.actorId),
      timestamp: evt.timestamp,
      ...(evt.metadata ? { metadata: { ...evt.metadata } } : {}),
    })),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function toInternalFoodRescue(
  doc: FoodRescueDocument
): InternalFoodRescue {
  return {
    ...toPublicFoodRescue(doc),
    pickupOtp: {
      hash: doc.pickupOtp.hash ?? null,
      encrypted: doc.pickupOtp.encrypted ?? null,
      expiresAt: doc.pickupOtp.expiresAt ?? null,
      attempts: doc.pickupOtp.attempts,
      lastAttemptAt: doc.pickupOtp.lastAttemptAt ?? null,
      lastGeneratedAt: doc.pickupOtp.lastGeneratedAt ?? null,
      verifiedAt: doc.pickupOtp.verifiedAt ?? null,
    },
    deliveryOtp: {
      hash: doc.deliveryOtp.hash ?? null,
      encrypted: doc.deliveryOtp.encrypted ?? null,
      expiresAt: doc.deliveryOtp.expiresAt ?? null,
      attempts: doc.deliveryOtp.attempts,
      lastAttemptAt: doc.deliveryOtp.lastAttemptAt ?? null,
      lastGeneratedAt: doc.deliveryOtp.lastGeneratedAt ?? null,
      verifiedAt: doc.deliveryOtp.verifiedAt ?? null,
    },
  };
}

export const FoodRescueModel: Model<FoodRescueRecord> =
  (mongoose.models.FoodRescue as Model<FoodRescueRecord> | undefined) ??
  mongoose.model<FoodRescueRecord>("FoodRescue", foodRescueSchema);
