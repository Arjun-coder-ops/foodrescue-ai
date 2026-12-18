/** Status of a rescue offer between an NGO and a surplus food listing. */
export type OfferStatus =
  | "recommended"
  | "pending"
  | "accepted"
  | "declined"
  | "expired";

/** Explainable AI matching signal used to rank NGO–donor pairings. */
export interface MatchFactor {
  label: string;
  score: number;
}

/** Claim or AI-recommended match linking a FoodListing to an NgoOrganization. */
export interface RescueOffer {
  id: string;
  listingId: string;
  listingTitle: string;
  donorName: string;
  ngoId: string;
  ngoName: string;
  requestedMeals: number;
  proposedPickupTime: string;
  distanceKm: number;
  aiMatchScore: number;
  matchFactors: MatchFactor[];
  status: OfferStatus;
  notes?: string;
  createdAt: string;
}
