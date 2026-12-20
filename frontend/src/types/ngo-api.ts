import type {
  BackendFoodCategory,
  BackendFoodListing,
  BackendFoodType,
  BackendGeoPoint,
  BackendListingStatus,
  BackendPaginationMeta,
  BackendQuantityUnit,
  AllowedListingImageMimeType,
} from "@/types/donor";

export const NGO_ACCEPTED_FOOD_TYPES = [
  "vegetarian",
  "non_vegetarian",
  "vegan",
] as const;
export type BackendNgoAcceptedFoodType =
  (typeof NGO_ACCEPTED_FOOD_TYPES)[number];

export const OPERATING_DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export type BackendOperatingDay = (typeof OPERATING_DAYS)[number];

export const BACKEND_NGO_VERIFICATION_STATUSES = [
  "pending",
  "verified",
  "rejected",
] as const;
export type BackendNgoVerificationStatus =
  (typeof BACKEND_NGO_VERIFICATION_STATUSES)[number];

export interface BackendOperatingHours {
  open: string;
  close: string;
}

export interface BackendPublicNgoProfile {
  id: string;
  organizationName: string;
  registrationNumber: string | null;
  description: string | null;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string | null;
  addressLine: string;
  city: string;
  district: string;
  state: string;
  postalCode: string;
  location: BackendGeoPoint;
  acceptedFoodTypes: BackendNgoAcceptedFoodType[];
  maxMealCapacity: number;
  operatingHours: BackendOperatingHours | null;
  operatingDays: BackendOperatingDay[];
  isCurrentlyAccepting: boolean;
  verificationStatus: BackendNgoVerificationStatus;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  distanceKm?: number;
}

export interface RegisterBackendNgoInput {
  organizationName: string;
  registrationNumber?: string | null;
  description?: string | null;
  contactPerson: string;
  contactPhone: string;
  contactEmail?: string | null;
  addressLine: string;
  city: string;
  district: string;
  state: string;
  postalCode: string;
  location: BackendGeoPoint;
  acceptedFoodTypes: BackendNgoAcceptedFoodType[];
  maxMealCapacity: number;
  operatingHours?: BackendOperatingHours | null;
  operatingDays?: BackendOperatingDay[];
  isCurrentlyAccepting?: boolean;
}

export type UpdateBackendNgoProfileInput = Partial<RegisterBackendNgoInput>;

export interface EligibleVolunteerSummary {
  id: string;
  fullName: string;
  phoneNumber: string | null;
}

export const BACKEND_OFFER_STATUSES = [
  "queued",
  "pending",
  "accepted",
  "rejected",
  "expired",
  "cancelled",
] as const;
export type BackendOfferStatus = (typeof BACKEND_OFFER_STATUSES)[number];

export const NGO_VISIBLE_OFFER_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "expired",
  "cancelled",
] as const;
export type NgoVisibleOfferStatus =
  (typeof NGO_VISIBLE_OFFER_STATUSES)[number];

export interface BackendMatchScoreBreakdown {
  proximityScore: number;
  capacityScore: number;
  safeWindowScore: number;
  availabilityScore: number;
}

export interface BackendMatchReasons {
  distanceKm: number;
  foodCompatibility: string;
  capacityFit: string;
  remainingSafeMinutes: number;
  heuristicNote: string;
  breakdown: BackendMatchScoreBreakdown;
}

export interface BackendFoodOffer {
  id: string;
  listingId: string;
  ngoId: string;
  donorId: string;
  rank: number;
  matchScore: number;
  matchReasons: BackendMatchReasons;
  distanceKm: number;
  estimatedTravelMinutes: number | null;
  status: BackendOfferStatus;
  offeredAt: string | null;
  respondedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackendOfferListingSummary {
  id: string;
  foodName: string;
  description: string | null;
  category: BackendFoodCategory;
  quantity: number;
  quantityUnit: BackendQuantityUnit;
  foodType: BackendFoodType;
  preparedAt: string;
  safeUntil: string;
  pickupAddress: string;
  location: BackendGeoPoint;
  status: BackendListingStatus;
}

export interface BackendNgoOfferView extends BackendFoodOffer {
  listing: BackendOfferListingSummary | null;
}

export const BACKEND_RESCUE_STATUSES = [
  "assigned",
  "in_transit",
  "delivered",
  "cancelled",
] as const;
export type BackendRescueStatus = (typeof BACKEND_RESCUE_STATUSES)[number];

export interface BackendOtpSummary {
  generated: boolean;
  expiresAt: string | null;
  verifiedAt: string | null;
  attempts: number;
  maxAttempts: number;
}

export interface BackendRescueProofMetadata {
  objectKey: string;
  contentType: AllowedListingImageMimeType;
  size: number;
  uploadedAt: string;
  uploadedBy: string;
}

export interface BackendRescueAuditEvent {
  eventType: string;
  actorId: string;
  timestamp: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface BackendPublicFoodRescue {
  id: string;
  listingId: string;
  offerId: string;
  donorId: string;
  ngoId: string;
  ngoUserId: string;
  volunteerId: string;
  assignedBy: string;
  assignedAt: string;
  status: BackendRescueStatus;
  pickupOtpStatus: BackendOtpSummary;
  deliveryOtpStatus: BackendOtpSummary;
  pickupProof: BackendRescueProofMetadata | null;
  deliveryProof: BackendRescueProofMetadata | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancellationReason: string | null;
  auditTrail: BackendRescueAuditEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface RescueParticipantNgoSummary {
  id: string;
  organizationName: string;
  addressLine: string;
  city: string;
  district: string;
  state: string;
  postalCode: string;
  location: BackendGeoPoint;
}

export interface ParticipantRescueDetailsResponse {
  rescue: BackendPublicFoodRescue;
  listing: BackendOfferListingSummary | null;
  ngo: RescueParticipantNgoSummary | null;
}

export interface DeliveryOtpResponse {
  rescueId: string;
  otp: string;
  expiresAt: string;
  attemptsRemaining: number;
  deliveryChannel: string;
}

export interface DeliveryOtpRegeneratedResponse {
  rescueId: string;
  expiresAt: string;
}

export interface BackendPresignedProofDownload {
  objectKey: string;
  contentType: AllowedListingImageMimeType;
  size: number;
  uploadedAt: string;
  url: string;
  expiresIn: number;
}

export interface RescueProofUrlsResponse {
  rescueId: string;
  pickupProof: BackendPresignedProofDownload | null;
  deliveryProof: BackendPresignedProofDownload | null;
}

export const BACKEND_NOTIFICATION_TYPES = [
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
export type BackendNotificationType =
  (typeof BACKEND_NOTIFICATION_TYPES)[number];

export type BackendNotificationEntityType =
  | "food_listing"
  | "food_offer"
  | "food_rescue"
  | "ngo";

export interface BackendNotification {
  id: string;
  recipientId: string;
  type: BackendNotificationType;
  title: string;
  message: string;
  relatedEntityType: BackendNotificationEntityType;
  relatedEntityId: string;
  readAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface PaginatedNgosResponse {
  ngos: BackendPublicNgoProfile[];
  pagination: BackendPaginationMeta;
}

export interface PaginatedNgoOffersResponse {
  offers: BackendNgoOfferView[];
  pagination: BackendPaginationMeta;
}

export interface PaginatedVolunteersResponse {
  volunteers: EligibleVolunteerSummary[];
  pagination: BackendPaginationMeta;
}

export interface PaginatedRescuesResponse {
  rescues: BackendPublicFoodRescue[];
  pagination: BackendPaginationMeta;
}

export interface AcceptOfferResponse {
  offer: BackendFoodOffer;
  listing: BackendFoodListing;
}

export interface RejectOfferResponse {
  offer: BackendFoodOffer;
}

export interface VerifyDeliveryResponse {
  rescue: BackendPublicFoodRescue;
  listing: BackendFoodListing;
}

export interface CancelRescueResponse {
  rescue: BackendPublicFoodRescue;
  listing: BackendFoodListing;
}

export const NGO_FOOD_TYPE_LABELS: Record<BackendNgoAcceptedFoodType, string> =
  {
    vegetarian: "Vegetarian",
    non_vegetarian: "Non-vegetarian",
    vegan: "Vegan",
  };

export const OPERATING_DAY_LABELS: Record<BackendOperatingDay, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

export const BACKEND_RESCUE_STATUS_LABELS: Record<
  BackendRescueStatus,
  string
> = {
  assigned: "Assigned (awaiting pickup)",
  in_transit: "In transit to NGO",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const BACKEND_OFFER_STATUS_LABELS: Record<BackendOfferStatus, string> = {
  queued: "Queued",
  pending: "Awaiting response",
  accepted: "Accepted",
  rejected: "Rejected",
  expired: "Expired",
  cancelled: "Cancelled",
};
