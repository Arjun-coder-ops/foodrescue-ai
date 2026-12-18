import type { DeliveryProof } from "./rescue-workflow";

/** Cold-chain and dispatch lifecycle states for an active rescue pickup. */
export type PickupStatus =
  | "scheduled"
  | "driver_assigned"
  | "en_route_donor"
  | "loaded"
  | "in_transit_ngo"
  | "delivered"
  | "issue_reported";

/** Vehicle thermal capability for winter food safety. */
export type VehicleTemperatureMode =
  | "insulated_hot"
  | "refrigerated"
  | "dual_zone"
  | "ambient_van";

/** Audit milestone along a single rescue delivery. */
export interface PickupCheckpoint {
  id: string;
  label: string;
  timestamp: string | null;
  completed: boolean;
}

/** Scheduled or active transport dispatch from donor to NGO kitchen. */
export interface Pickup {
  id: string;
  offerId: string;
  listingId: string;
  listingTitle: string;
  donorName: string;
  donorAddress: string;
  ngoName: string;
  ngoAddress: string;
  courierName: string;
  courierPhone: string;
  vehicleLabel: string;
  temperatureMode: VehicleTemperatureMode;
  recordedTempCelsius: number;
  distanceKm: number;
  etaMinutes: number;
  scheduledWindowStart: string;
  scheduledWindowEnd: string;
  estimatedMeals: number;
  status: PickupStatus;
  checkpoints: PickupCheckpoint[];
  instructions?: string;
  deliveryProof?: DeliveryProof;
}
