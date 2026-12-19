import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/app/auth/AuthProvider";
import type {
  DietaryTag,
  EventPreAlert,
  EventPreAlertDraft,
  FoodCategory,
  FoodListing,
  StorageRequirement,
} from "@/types";

export interface ListingDraft {
  title: string;
  description: string;
  category: FoodCategory;
  storage: StorageRequirement;
  quantityKg: number;
  estimatedMeals: number;
  pickupAddress: string;
  district: string;
  allergens: string[];
  dietaryTags: DietaryTag[];
  deadlineMinutes: number;
}

interface LocalRescueContextValue {
  listings: FoodListing[];
  eventPreAlerts: EventPreAlert[];
  createListing: (draft: ListingDraft) => FoodListing;
  createEventPreAlert: (draft: EventPreAlertDraft) => EventPreAlert | null;
}

const LocalRescueContext = createContext<LocalRescueContextValue | null>(null);

function futureIso(minutes: number) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

function targetTemperature(storage: StorageRequirement) {
  switch (storage) {
    case "hot_hold":
      return "63°C or higher";
    case "chilled":
      return "0°C to 4°C";
    case "frozen":
      return "-18°C or colder";
    case "ambient":
      return "Dry, room-temperature storage";
  }
}

export function LocalRescueProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [eventPreAlerts, setEventPreAlerts] = useState<EventPreAlert[]>([]);
  const currentUserId = useRef<string | null>(user?.id ?? null);

  useEffect(() => {
    const userId = user?.id ?? null;
    if (currentUserId.current === userId) return;
    currentUserId.current = userId;
    setListings([]);
    setEventPreAlerts([]);
  }, [user?.id]);

  const createListing = useCallback(
    (draft: ListingDraft) => {
      if (!user || user.role !== "donor") {
        throw new Error("Only an authenticated donor can create a food listing.");
      }

      const listing: FoodListing = {
        id: crypto.randomUUID(),
        title: draft.title.trim(),
        description: draft.description.trim(),
        donorId: user.id,
        donorName: user.name || user.email,
        category: draft.category,
        storage: draft.storage,
        dietaryTags: draft.dietaryTags,
        allergens: draft.allergens,
        quantityKg: draft.quantityKg,
        estimatedMeals: draft.estimatedMeals,
        targetTempCelsius: targetTemperature(draft.storage),
        pickupAddress: draft.pickupAddress.trim(),
        district: draft.district.trim(),
        expiresAt: futureIso(draft.deadlineMinutes),
        status: "available",
        createdAt: new Date().toISOString(),
      };

      setListings((current) => [listing, ...current]);
      return listing;
    },
    [user],
  );

  const createEventPreAlert = useCallback(
    (draft: EventPreAlertDraft) => {
      if (!user || user.role !== "donor") {
        throw new Error("Only an authenticated donor can create an event notice.");
      }

      const eventTimestamp = new Date(draft.eventAt).getTime();
      if (
        !draft.eventName.trim() ||
        !draft.pickupAddress.trim() ||
        !draft.district.trim() ||
        !Number.isFinite(eventTimestamp) ||
        eventTimestamp <= Date.now() ||
        !Number.isInteger(draft.expectedMeals) ||
        draft.expectedMeals <= 0
      ) {
        return null;
      }

      const preAlert: EventPreAlert = {
        id: crypto.randomUUID(),
        eventName: draft.eventName.trim(),
        donorName: user.name || user.email,
        pickupAddress: draft.pickupAddress.trim(),
        district: draft.district.trim(),
        eventAt: new Date(eventTimestamp).toISOString(),
        expectedMeals: draft.expectedMeals,
        createdAt: new Date().toISOString(),
      };
      setEventPreAlerts((current) => [preAlert, ...current]);
      return preAlert;
    },
    [user],
  );

  const value = useMemo(
    () => ({ listings, eventPreAlerts, createListing, createEventPreAlert }),
    [createEventPreAlert, createListing, eventPreAlerts, listings],
  );

  return (
    <LocalRescueContext.Provider value={value}>
      {children}
    </LocalRescueContext.Provider>
  );
}

export function useLocalRescue() {
  const context = useContext(LocalRescueContext);
  if (!context) {
    throw new Error("useLocalRescue must be used within LocalRescueProvider");
  }
  return context;
}
