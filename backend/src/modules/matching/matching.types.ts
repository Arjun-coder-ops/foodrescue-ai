import type {
  FoodCategory,
  FoodType,
  GeoPoint,
  ListingStatus,
  QuantityUnit,
} from "../listings/listing.types.js";
import type {
  NgoAcceptedFoodType,
  NgoProfileVerificationStatus,
} from "../ngos/ngo.types.js";

export const OFFER_STATUSES = [
  "queued",
  "pending",
  "accepted",
  "rejected",
  "expired",
  "cancelled",
] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const MATCHING_CONFIG = {
  DEFAULT_RADIUS_KM: 25,
  MAX_RADIUS_KM: 100,
  DEFAULT_OFFER_RESPONSE_WINDOW_MINUTES: 5,
  SAFETY_BUFFER_MINUTES: 20,
  HEURISTIC_TRAVEL_SPEED_KMH: 20,
  WEIGHTS: {
    PROXIMITY_MAX: 40,
    CAPACITY_MAX: 30,
    SAFE_WINDOW_MAX: 20,
    AVAILABILITY_MAX: 10,
  },
} as const;

export interface MatchScoreBreakdown {
  proximityScore: number;
  capacityScore: number;
  safeWindowScore: number;
  availabilityScore: number;
}

export interface MatchReasons {
  distanceKm: number;
  foodCompatibility: string;
  capacityFit: string;
  remainingSafeMinutes: number;
  heuristicNote: string;
  breakdown: MatchScoreBreakdown;
}

export interface FoodOffer {
  id: string;
  listingId: string;
  ngoId: string;
  donorId: string;
  rank: number;
  matchScore: number;
  matchReasons: MatchReasons;
  distanceKm: number;
  estimatedTravelMinutes: number | null;
  status: OfferStatus;
  offeredAt: Date | null;
  respondedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DonorOfferView extends FoodOffer {
  ngo: {
    id: string;
    organizationName: string;
    city: string;
    district: string;
    state: string;
    acceptedFoodTypes: NgoAcceptedFoodType[];
    maxMealCapacity: number;
    isCurrentlyAccepting: boolean;
    verificationStatus: NgoProfileVerificationStatus;
  } | null;
}

export interface NgoOfferView extends FoodOffer {
  listing: {
    id: string;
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
    status: ListingStatus;
  } | null;
}
