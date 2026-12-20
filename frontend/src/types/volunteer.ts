export {
  BACKEND_RESCUE_STATUSES,
  BACKEND_RESCUE_STATUS_LABELS,
  type BackendNotification,
  type BackendNotificationEntityType,
  type BackendNotificationType,
  type BackendOfferListingSummary,
  type BackendOtpSummary,
  type BackendPresignedProofDownload,
  type BackendPublicFoodRescue,
  type BackendRescueAuditEvent,
  type BackendRescueProofMetadata,
  type BackendRescueStatus,
  type PaginatedRescuesResponse,
  type ParticipantRescueDetailsResponse,
  type RescueParticipantNgoSummary,
  type RescueProofUrlsResponse,
} from "@/types/ngo-api";

export interface ListVolunteerRescuesParams {
  page?: number;
  limit?: number;
  status?: import("@/types/ngo-api").BackendRescueStatus;
}

export interface VerifyPickupOtpInput {
  rescueId: string;
  otp: string;
}

export interface VerifyPickupOtpResponse {
  rescue: import("@/types/ngo-api").BackendPublicFoodRescue;
}

export interface AttachRescueProofResponse {
  rescue: import("@/types/ngo-api").BackendPublicFoodRescue;
}
