/** Broad food category for handling, packaging, and NGO matching. */
export type FoodCategory =
  | "prepared_hot_meals"
  | "bakery_pastry"
  | "fresh_produce"
  | "dairy_chilled"
  | "packaged_pantry";

/** Thermal handling requirement during winter transit and holding. */
export type StorageRequirement =
  | "hot_hold"
  | "chilled"
  | "frozen"
  | "ambient";

/** Common dietary attributes tracked for shelter and kitchen distribution. */
export type DietaryTag =
  | "vegetarian"
  | "vegan"
  | "halal"
  | "gluten_free"
  | "dairy_free"
  | "nut_free";

/** Lifecycle state of a surplus food listing. */
export type ListingStatus =
  | "available"
  | "matched"
  | "pickup_scheduled"
  | "rescued"
  | "expired";

/** Surplus food batch published by a restaurant, hotel, caterer, or event. */
export interface FoodListing {
  id: string;
  title: string;
  description: string;
  donorId: string;
  donorName: string;
  donorVenueType: "restaurant" | "hotel" | "caterer" | "event_organizer";
  category: FoodCategory;
  storage: StorageRequirement;
  dietaryTags: DietaryTag[];
  dietaryPreference?: "veg" | "non_veg" | "mixed";
  allergens: string[];
  quantityKg: number;
  estimatedMeals: number;
  packagingSummary: string;
  targetTempCelsius: string;
  pickupAddress: string;
  district: string;
  pickupInstructions?: string;
  preparedAt?: string;
  pickupWindowStart: string;
  pickupWindowEnd: string;
  expiresAt: string;
  status: ListingStatus;
  aiUrgencyScore: number;
  imageUrl?: string;
  donorOtp?: string;
  ngoOtp?: string;
  flaggedReason?: string | null;
  createdAt: string;
}
