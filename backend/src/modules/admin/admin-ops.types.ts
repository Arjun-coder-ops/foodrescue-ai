import type {
  FoodCategory,
  FoodType,
  ListingStatus,
  PaginationMeta,
  QuantityUnit,
} from "../listings/listing.types.js";
import type { RescueStatus } from "../pickups/pickup.types.js";

export interface AdminListingFeedItem {
  id: string;
  donorId: string;
  foodName: string;
  category: FoodCategory;
  quantity: number;
  quantityUnit: QuantityUnit;
  foodType: FoodType;
  preparedAt: Date;
  safeUntil: Date;
  pickupAddress: string;
  status: ListingStatus;
  imageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminRescueFeedItem {
  id: string;
  listingId: string;
  offerId: string;
  donorId: string;
  ngoId: string;
  ngoUserId: string;
  volunteerId: string;
  listingFoodName: string | null;
  listingQuantity: number | null;
  listingQuantityUnit: QuantityUnit | null;
  ngoOrganizationName: string | null;
  status: RescueStatus;
  assignedAt: Date;
  pickupVerifiedAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  pickupProofUploaded: boolean;
  deliveryProofUploaded: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminListingFeedResult {
  listings: AdminListingFeedItem[];
  pagination: PaginationMeta;
}

export interface AdminRescueFeedResult {
  rescues: AdminRescueFeedItem[];
  pagination: PaginationMeta;
}
