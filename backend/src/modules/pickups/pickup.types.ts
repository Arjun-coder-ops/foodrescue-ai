import type { AllowedImageMimeType } from "../uploads/upload.types.js";

export const RESCUE_STATUSES = [
  "assigned",
  "in_transit",
  "delivered",
  "cancelled",
] as const;
export type RescueStatus = (typeof RESCUE_STATUSES)[number];

export const RESCUE_AUDIT_EVENT_TYPES = [
  "rescue_assigned",
  "volunteer_reassigned",
  "pickup_otp_generated",
  "pickup_otp_regenerated",
  "pickup_verification_succeeded",
  "pickup_verification_failed",
  "pickup_completed",
  "delivery_otp_generated",
  "delivery_otp_regenerated",
  "delivery_verification_succeeded",
  "delivery_verification_failed",
  "delivery_completed",
  "pickup_proof_attached",
  "delivery_proof_attached",
  "rescue_cancelled",
] as const;
export type RescueAuditEventType = (typeof RESCUE_AUDIT_EVENT_TYPES)[number];

export interface OtpStoredState {
  hash: string | null;
  encrypted: string | null;
  expiresAt: Date | null;
  attempts: number;
  lastAttemptAt: Date | null;
  lastGeneratedAt: Date | null;
  verifiedAt: Date | null;
}

export interface PublicOtpSummary {
  generated: boolean;
  expiresAt: Date | null;
  verifiedAt: Date | null;
  attempts: number;
  maxAttempts: number;
}

export interface RescueProofMetadata {
  objectKey: string;
  contentType: AllowedImageMimeType;
  size: number;
  uploadedAt: Date;
  uploadedBy: string;
}

export interface RescueAuditEvent {
  eventType: RescueAuditEventType;
  actorId: string;
  timestamp: Date;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface PublicFoodRescue {
  id: string;
  listingId: string;
  offerId: string;
  donorId: string;
  ngoId: string;
  ngoUserId: string;
  volunteerId: string;
  assignedBy: string;
  assignedAt: Date;
  status: RescueStatus;
  pickupOtpStatus: PublicOtpSummary;
  deliveryOtpStatus: PublicOtpSummary;
  pickupProof: RescueProofMetadata | null;
  deliveryProof: RescueProofMetadata | null;
  cancelledAt: Date | null;
  cancelledBy: string | null;
  cancellationReason: string | null;
  auditTrail: RescueAuditEvent[];
  createdAt: Date;
  updatedAt: Date;
}

export interface InternalFoodRescue extends PublicFoodRescue {
  pickupOtp: OtpStoredState;
  deliveryOtp: OtpStoredState;
}
