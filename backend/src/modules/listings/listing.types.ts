import type { AllowedImageMimeType } from "../uploads/upload.types.js";

export const FOOD_CATEGORIES = [
  "cooked_meal",
  "rice",
  "bread",
  "snacks",
  "fruits",
  "vegetables",
  "other",
] as const;
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

export const QUANTITY_UNITS = ["plates", "kg", "packets", "litres"] as const;
export type QuantityUnit = (typeof QUANTITY_UNITS)[number];

export const FOOD_TYPES = [
  "vegetarian",
  "non_vegetarian",
  "vegan",
  "unknown",
] as const;
export type FoodType = (typeof FOOD_TYPES)[number];

export const LISTING_STATUSES = [
  "available",
  "reserved",
  "collected",
  "cancelled",
  "expired",
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export interface GeoPoint {
  type: "Point";
  coordinates: [number, number];
}

export interface ListingImageMetadata {
  objectKey: string;
  contentType: AllowedImageMimeType;
  size: number;
  uploadedAt: Date;
}

export interface FoodListing {
  id: string;
  donorId: string;
  foodName: string;
  description: string | null;
  category: FoodCategory;
  quantity: number;
  quantityUnit: QuantityUnit;
  foodType: FoodType;
  preparedAt: Date;
  safeUntil: Date;
  pickupAddress: string;
  location: GeoPoint;
  images: ListingImageMetadata[];
  status: ListingStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
