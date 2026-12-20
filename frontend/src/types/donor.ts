export const BACKEND_FOOD_CATEGORIES = [
  "cooked_meal",
  "rice",
  "bread",
  "snacks",
  "fruits",
  "vegetables",
  "other",
] as const;
export type BackendFoodCategory = (typeof BACKEND_FOOD_CATEGORIES)[number];

export const BACKEND_QUANTITY_UNITS = [
  "plates",
  "kg",
  "packets",
  "litres",
] as const;
export type BackendQuantityUnit = (typeof BACKEND_QUANTITY_UNITS)[number];

export const BACKEND_FOOD_TYPES = [
  "vegetarian",
  "non_vegetarian",
  "vegan",
  "unknown",
] as const;
export type BackendFoodType = (typeof BACKEND_FOOD_TYPES)[number];

export const BACKEND_LISTING_STATUSES = [
  "available",
  "reserved",
  "collected",
  "cancelled",
  "expired",
] as const;
export type BackendListingStatus = (typeof BACKEND_LISTING_STATUSES)[number];

export const ALLOWED_LISTING_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export type AllowedListingImageMimeType =
  (typeof ALLOWED_LISTING_IMAGE_MIME_TYPES)[number];

export const MAX_LISTING_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES_PER_LISTING = 5;

export interface BackendGeoPoint {
  type: "Point";
  /** GeoJSON coordinate order: [longitude, latitude] */
  coordinates: [number, number];
}

export interface BackendListingImageMetadata {
  objectKey: string;
  contentType: AllowedListingImageMimeType;
  size: number;
  uploadedAt: string;
}

export interface BackendFoodListing {
  id: string;
  donorId: string;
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
  images: BackendListingImageMetadata[];
  status: BackendListingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BackendPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListMyListingsParams {
  page?: number;
  limit?: number;
  status?: BackendListingStatus;
}

export interface ListMyListingsResponse {
  listings: BackendFoodListing[];
  pagination: BackendPaginationMeta;
}

export interface CreateBackendListingInput {
  foodName: string;
  description?: string | null;
  category: BackendFoodCategory;
  quantity: number;
  quantityUnit: BackendQuantityUnit;
  foodType: BackendFoodType;
  preparedAt: string;
  safeUntil: string;
  pickupAddress: string;
  location: BackendGeoPoint;
  imageObjectKeys: string[];
}

export interface UpdateBackendListingInput {
  foodName?: string;
  description?: string | null;
  category?: BackendFoodCategory;
  quantity?: number;
  quantityUnit?: BackendQuantityUnit;
  foodType?: BackendFoodType;
  preparedAt?: string;
  safeUntil?: string;
  pickupAddress?: string;
  location?: BackendGeoPoint;
  imageObjectKeys?: string[];
}

export interface PresignedUploadRequestPayload {
  fileName: string;
  contentType: AllowedListingImageMimeType;
  size: number;
}

export interface PresignedUploadResponsePayload {
  uploadUrl: string;
  objectKey: string;
  expiresIn: number;
  method: "PUT";
}

export interface BackendListingImageDownload {
  objectKey: string;
  contentType: AllowedListingImageMimeType;
  size: number;
  uploadedAt: string;
  url: string;
  expiresIn: number;
}

export interface GetListingImagesResponse {
  listingId: string;
  images: BackendListingImageDownload[];
}

export const BACKEND_FOOD_CATEGORY_LABELS: Record<BackendFoodCategory, string> =
  {
    cooked_meal: "Cooked meal",
    rice: "Rice",
    bread: "Bread",
    snacks: "Snacks",
    fruits: "Fruits",
    vegetables: "Vegetables",
    other: "Other",
  };

export const BACKEND_FOOD_TYPE_LABELS: Record<BackendFoodType, string> = {
  vegetarian: "Vegetarian",
  non_vegetarian: "Non-vegetarian",
  vegan: "Vegan",
  unknown: "Unknown / mixed",
};

export const BACKEND_QUANTITY_UNIT_LABELS: Record<BackendQuantityUnit, string> =
  {
    plates: "plates",
    kg: "kg",
    packets: "packets",
    litres: "litres",
  };

export const BACKEND_LISTING_STATUS_LABELS: Record<
  BackendListingStatus,
  string
> = {
  available: "Available",
  reserved: "Reserved",
  collected: "Collected",
  cancelled: "Cancelled",
  expired: "Expired",
};
