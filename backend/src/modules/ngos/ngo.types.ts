import type { GeoPoint } from "../listings/listing.types.js";

export const NGO_ACCEPTED_FOOD_TYPES = [
  "vegetarian",
  "non_vegetarian",
  "vegan",
] as const;
export type NgoAcceptedFoodType = (typeof NGO_ACCEPTED_FOOD_TYPES)[number];

export const OPERATING_DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export type OperatingDay = (typeof OPERATING_DAYS)[number];

export const NGO_PROFILE_VERIFICATION_STATUSES = [
  "pending",
  "verified",
  "rejected",
] as const;
export type NgoProfileVerificationStatus =
  (typeof NGO_PROFILE_VERIFICATION_STATUSES)[number];

export interface OperatingHours {
  open: string;
  close: string;
}

export interface PublicNgoProfile {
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
  location: GeoPoint;
  acceptedFoodTypes: NgoAcceptedFoodType[];
  maxMealCapacity: number;
  operatingHours: OperatingHours | null;
  operatingDays: OperatingDay[];
  isCurrentlyAccepting: boolean;
  verificationStatus: NgoProfileVerificationStatus;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  distanceKm?: number;
}

export interface AdminNgoReviewProfile extends PublicNgoProfile {
  userId: string;
  verificationNotes: string | null;
  verifiedBy: string | null;
  rejectedAt: Date | null;
}

export interface EligibleVolunteerSummary {
  id: string;
  fullName: string;
  phoneNumber: string | null;
}

export const CRITICAL_NGO_IDENTITY_FIELDS = [
  "organizationName",
  "registrationNumber",
  "addressLine",
  "city",
  "district",
  "state",
  "postalCode",
  "location",
] as const;
