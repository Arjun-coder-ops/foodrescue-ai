import type { FoodCategory } from "./food-listing";

/** Verification state for receiving NGOs and community kitchens. */
export type VerificationStatus = "verified" | "pending_review" | "suspended";

/** Receiving charity, shelter, or community kitchen organization. */
export interface NgoOrganization {
  id: string;
  name: string;
  type: "community_kitchen" | "winter_shelter" | "food_bank" | "youth_center";
  verificationStatus: VerificationStatus;
  district: string;
  address: string;
  coordinatorName: string;
  coordinatorPhone: string;
  dailyMealCapacity: number;
  currentDemandMeals: number;
  coldStorageAvailable: boolean;
  hotHoldingAvailable: boolean;
  acceptedCategories: FoodCategory[];
  activeWinterPrograms: string[];
  acceptsNonVeg?: boolean;
  acceptanceRatePercent?: number;
  distanceKmFromHub?: number;
  estimatedTravelMinutes?: number;
  submittedDocuments?: string[];
  reviewNote?: string;
}
