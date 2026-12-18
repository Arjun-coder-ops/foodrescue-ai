import type {
  DietaryTag,
  FoodCategory,
  StorageRequirement,
} from "./food-listing";

export type DietaryPreference = "veg" | "non_veg" | "mixed";

export interface MatchingFactorScore {
  id:
    | "distance"
    | "travel_time"
    | "capacity"
    | "compatibility"
    | "acceptance_history"
    | "safe_window";
  label: string;
  weightPercent: number;
  score: number;
  detail: string;
}

export interface MatchingCandidateResult {
  ngoId: string;
  ngoName: string;
  district: string;
  distanceKm: number;
  estimatedTravelMinutes: number;
  availableCapacityMeals: number;
  acceptanceRatePercent: number;
  eligible: boolean;
  exclusionReason: string | null;
  overallScore: number;
  rank: number | null;
  factors: MatchingFactorScore[];
}

export interface EscalationEvent {
  id: string;
  listingId: string;
  timestampLabel: string;
  eventType:
    | "listing_created"
    | "ngos_ranked"
    | "offer_dispatched"
    | "timeout_expired"
    | "offer_escalated"
    | "offer_accepted"
    | "pickup_assigned";
  ngoId?: string;
  ngoName?: string;
  title: string;
  detail: string;
}

export type EscalationWorkflowStatus =
  | "awaiting_ngo_response"
  | "escalated"
  | "accepted"
  | "exhausted"
  | "expired";

export interface EscalationWorkflowState {
  listingId: string;
  status: EscalationWorkflowStatus;
  currentRankIndex: number;
  currentNgoId: string | null;
  currentNgoName: string | null;
  offerTimeoutSeconds: number;
  remainingOfferSeconds: number;
  candidateNgoIds: string[];
  nextCandidateReason: string;
  events: EscalationEvent[];
}

export interface DeliveryProof {
  pickupOtpCode: string;
  pickupVerifiedAt: string | null;
  deliveryOtpCode: string;
  deliveryVerifiedAt: string | null;
  photoDataUrl: string | null;
  photoFileName: string | null;
  notes: string;
}

export interface AdminReviewRecord {
  id: string;
  ngoId: string;
  ngoName: string;
  decision: "verified" | "suspended" | "pending_review";
  reviewerName: string;
  timestamp: string;
  note: string;
}

export interface VoiceExtractionPreview {
  transcript: string;
  title: string;
  description: string;
  quantityKg: number;
  estimatedMeals: number;
  dietaryPreference: DietaryPreference;
  category: FoodCategory;
  storage: StorageRequirement;
  dietaryTags: DietaryTag[];
  allergens: string[];
  preparationTimeText: string;
  safeWindowHours: number;
  confidenceLabel: string;
}

export interface AlgorithmComparisonResult {
  strategyId: "broadcast" | "nearest_only" | "foodrescue_ranked_escalation";
  label: string;
  shortLabel: string;
  totalListings: number;
  matchedBeforeExpiry: number;
  unmatchedListings: number;
  matchRatePercent: number;
  medianMatchMinutes: number;
  avgSafeBufferMinutes: number;
  description: string;
}

export interface CitySimulationSummary {
  donorCount: number;
  ngoCount: number;
  listingCount: number;
  seedLabel: string;
  results: AlgorithmComparisonResult[];
}
