import type {
  FoodCategory,
  ListingStatus,
  OfferStatus,
  PickupStatus,
  StorageRequirement,
} from "@/types";

/** Format weight in kilograms with one decimal when below 100 kg. */
export function formatWeightKg(kg: number): string {
  if (kg >= 100) {
    return `${Math.round(kg).toLocaleString()} kg`;
  }
  return `${kg.toFixed(1)} kg`;
}

/** Format meal count using compact grouping. */
export function formatMeals(meals: number): string {
  return `${meals.toLocaleString()} meals`;
}

/** Format a pickup time window from two ISO timestamps (HH:mm - HH:mm). */
export function formatTimeWindow(
  startIso?: string,
  endIso?: string,
): string {
  if (!startIso || !endIso) return "Pickup time not set";

  const fmt = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${fmt.format(new Date(startIso))}–${fmt.format(new Date(endIso))}`;
}

/** Human-readable food category labels. */
export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  prepared_hot_meals: "Prepared hot meals",
  bakery_pastry: "Bakery & bread",
  fresh_produce: "Fresh produce",
  dairy_chilled: "Chilled dairy & proteins",
  packaged_pantry: "Packaged pantry",
};

/** Human-readable thermal storage requirement labels. */
export const STORAGE_LABELS: Record<StorageRequirement, string> = {
  hot_hold: "Hot hold (63°C+)",
  chilled: "Chilled (0–4°C)",
  frozen: "Frozen (-18°C)",
  ambient: "Ambient dry",
};

/** Human-readable listing status labels. */
export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  available: "Available",
  matched: "AI matched",
  pickup_scheduled: "Pickup scheduled",
  rescued: "Rescued",
  expired: "Expired",
};

/** Human-readable offer status labels. */
export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  recommended: "AI recommended",
  pending: "Awaiting reply",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
};

/** Human-readable pickup status labels. */
export const PICKUP_STATUS_LABELS: Record<PickupStatus, string> = {
  scheduled: "Scheduled",
  driver_assigned: "Driver assigned",
  en_route_donor: "En route to donor",
  loaded: "Loaded",
  in_transit_ngo: "In transit to NGO",
  delivered: "Delivered",
  issue_reported: "Attention needed",
};
