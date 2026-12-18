/** Primary operational roles across FoodRescue AI. */
export type UserRole = "donor" | "ngo" | "courier" | "admin";

/** Venue classifications for surplus food donors. */
export type DonorVenueType =
  | "restaurant"
  | "hotel"
  | "caterer"
  | "event_organizer";

/** Authenticated or active workspace user profile. */
export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organizationId: string;
  organizationName: string;
  venueType?: DonorVenueType;
  phone: string;
  district: string;
  verified: boolean;
  avatarInitials: string;
}
