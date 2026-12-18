import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { mockUsers } from "@/data";
import { evaluateNgoMatchesForListing } from "@/lib/matching-engine";
import { buildInitialDemoState } from "@/services/foodrescue-api";
import type {
  AdminReviewRecord,
  DietaryPreference,
  DietaryTag,
  EscalationWorkflowState,
  FoodCategory,
  FoodListing,
  NgoOrganization,
  Pickup,
  RescueOffer,
  StorageRequirement,
  User,
  UserRole,
  VerificationStatus,
} from "@/types";

const STORAGE_KEY = "foodrescue-demo-store-v1";

export interface CreateListingInput {
  title: string;
  description: string;
  donorName: string;
  donorVenueType: FoodListing["donorVenueType"];
  category: FoodCategory;
  storage: StorageRequirement;
  dietaryPreference: DietaryPreference;
  dietaryTags: DietaryTag[];
  allergens: string[];
  quantityKg: number;
  estimatedMeals: number;
  packagingSummary: string;
  targetTempCelsius: string;
  pickupAddress: string;
  district: string;
  pickupInstructions?: string;
  preparedAtIso: string;
  safeWindowHours: number;
  imageUrl?: string;
}

interface PersistedDemoState {
  activeRole: UserRole;
  activeUser: User;
  listings: FoodListing[];
  ngos: NgoOrganization[];
  offers: RescueOffer[];
  pickups: Pickup[];
  escalations: Record<string, EscalationWorkflowState>;
  adminReviews: AdminReviewRecord[];
  completedImpactBonus: {
    meals: number;
    weightKg: number;
    pickups: number;
  };
}

interface ActionResult {
  ok: boolean;
  message: string;
}

export interface DemoStoreContextValue extends PersistedDemoState {
  signInAsRole: (
    role: UserRole,
    overrides?: { name?: string; organizationName?: string; district?: string }
  ) => void;
  createListing: (input: CreateListingInput) => FoodListing;
  acceptOffer: (offerId: string) => ActionResult;
  declineOffer: (offerId: string) => ActionResult;
  advanceEscalation: (listingId: string) => ActionResult;
  claimPickup: (pickupId: string) => ActionResult;
  verifyPickupOtp: (pickupId: string, code: string) => ActionResult;
  verifyDeliveryWithProof: (
    pickupId: string,
    code: string,
    photoDataUrl: string | null,
    photoFileName: string | null,
    notes?: string
  ) => ActionResult;
  reviewNgoVerification: (
    ngoId: string,
    decision: VerificationStatus,
    note: string
  ) => void;
  updateListingFlag: (listingId: string, flaggedReason: string | null) => void;
  resetDemoData: () => void;
}

const DemoStoreContext = createContext<DemoStoreContextValue | null>(null);

function makeSixDigitCode(seed: number): string {
  const num = 100000 + ((seed * 7919 + Date.now()) % 899999);
  return String(num);
}

function nowTimeLabel(): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

const ADMIN_DEMO_USER: User = {
  id: "usr-admin-01",
  name: "Arjun Mehta",
  email: "arjun.admin@foodrescue-demo.org",
  role: "admin",
  organizationId: "platform-ops",
  organizationName: "FoodRescue Operations (Demo)",
  phone: "+91 98250 00101",
  district: "Alkapuri",
  verified: true,
  avatarInitials: "AM",
};

function getPresetUserForRole(role: UserRole): User {
  if (role === "admin") return ADMIN_DEMO_USER;
  return mockUsers.find((u) => u.role === role) ?? mockUsers[0];
}

function createFreshState(): PersistedDemoState {
  const seed = buildInitialDemoState();
  return {
    activeRole: "donor",
    activeUser: getPresetUserForRole("donor"),
    ...seed,
  };
}

function loadInitialState(): PersistedDemoState {
  if (typeof window === "undefined") return createFreshState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createFreshState();
    const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
    if (
      !Array.isArray(parsed.listings) ||
      !Array.isArray(parsed.ngos) ||
      !Array.isArray(parsed.offers) ||
      !Array.isArray(parsed.pickups)
    ) {
      return createFreshState();
    }
    const fresh = createFreshState();
    return {
      activeRole: parsed.activeRole ?? fresh.activeRole,
      activeUser: parsed.activeUser ?? fresh.activeUser,
      listings: parsed.listings,
      ngos: parsed.ngos,
      offers: parsed.offers,
      pickups: parsed.pickups,
      escalations: parsed.escalations ?? fresh.escalations,
      adminReviews: parsed.adminReviews ?? fresh.adminReviews,
      completedImpactBonus:
        parsed.completedImpactBonus ?? fresh.completedImpactBonus,
    };
  } catch {
    return createFreshState();
  }
}

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedDemoState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }, [state]);

  const signInAsRole = useCallback(
    (
      role: UserRole,
      overrides?: { name?: string; organizationName?: string; district?: string }
    ) => {
      const base = getPresetUserForRole(role);
      const name = overrides?.name?.trim() || base.name;
      const initials = name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("");
      setState((prev) => ({
        ...prev,
        activeRole: role,
        activeUser: {
          ...base,
          name,
          organizationName:
            overrides?.organizationName?.trim() || base.organizationName,
          district: overrides?.district?.trim() || base.district,
          avatarInitials: initials || base.avatarInitials,
        },
      }));
    },
    []
  );

  const createListing = useCallback((input: CreateListingInput): FoodListing => {
    const id = `lst-${Date.now().toString(36)}`;
    const now = Date.now();
    const expiresAt = new Date(
      now + input.safeWindowHours * 3600_000
    ).toISOString();
    const pickupWindowStart = new Date(now + 15 * 60_000).toISOString();
    const pickupWindowEnd = new Date(
      now + Math.min(input.safeWindowHours * 60 - 20, 90) * 60_000
    ).toISOString();
    const donorOtp = makeSixDigitCode(17);
    const ngoOtp = makeSixDigitCode(53);

    const newListing: FoodListing = {
      id,
      title: input.title.trim(),
      description: input.description.trim(),
      donorId: "usr-donor-demo",
      donorName: input.donorName.trim(),
      donorVenueType: input.donorVenueType,
      category: input.category,
      storage: input.storage,
      dietaryTags: input.dietaryTags,
      dietaryPreference: input.dietaryPreference,
      allergens:
        input.allergens.length > 0 ? input.allergens : ["None declared"],
      quantityKg: input.quantityKg,
      estimatedMeals: input.estimatedMeals,
      packagingSummary: input.packagingSummary.trim(),
      targetTempCelsius: input.targetTempCelsius.trim(),
      pickupAddress: input.pickupAddress.trim(),
      district: input.district.trim(),
      pickupInstructions: input.pickupInstructions?.trim(),
      preparedAt: input.preparedAtIso,
      pickupWindowStart,
      pickupWindowEnd,
      expiresAt,
      status: "matched",
      aiUrgencyScore: input.safeWindowHours <= 3 ? 93 : 82,
      imageUrl: input.imageUrl,
      donorOtp,
      ngoOtp,
      flaggedReason: null,
      createdAt: new Date(now).toISOString(),
    };

    setState((prev) => {
      const ranked = evaluateNgoMatchesForListing(newListing, prev.ngos, {
        referenceNowMs: now,
      });
      const eligible = ranked.filter((r) => r.eligible);
      const firstCandidate = eligible[0] ?? null;
      const secondCandidate = eligible[1] ?? null;

      const generatedOffers: RescueOffer[] = eligible.slice(0, 3).map((c, idx) => ({
        id: `ofr-${id}-${idx + 1}`,
        listingId: id,
        listingTitle: newListing.title,
        donorName: newListing.donorName,
        ngoId: c.ngoId,
        ngoName: c.ngoName,
        requestedMeals: newListing.estimatedMeals,
        proposedPickupTime: pickupWindowStart,
        distanceKm: c.distanceKm,
        aiMatchScore: c.overallScore,
        matchFactors: c.factors.slice(0, 3).map((f) => ({
          label: `${f.label}: ${f.detail}`,
          score: f.score,
        })),
        status: idx === 0 ? "pending" : "recommended",
        notes:
          idx === 0
            ? "Primary AI offer active — awaiting NGO confirmation within 8-minute SLA."
            : `Ranked #${idx + 1} backup NGO queued for automatic escalation.`,
        createdAt: new Date(now).toISOString(),
      }));

      const workflow: EscalationWorkflowState = {
        listingId: id,
        status: firstCandidate ? "awaiting_ngo_response" : "exhausted",
        currentRankIndex: 0,
        currentNgoId: firstCandidate?.ngoId ?? null,
        currentNgoName: firstCandidate?.ngoName ?? null,
        offerTimeoutSeconds: 480,
        remainingOfferSeconds: firstCandidate ? 480 : 0,
        candidateNgoIds: eligible.map((c) => c.ngoId),
        nextCandidateReason: secondCandidate
          ? `${secondCandidate.ngoName} (${secondCandidate.district}) holds ${secondCandidate.availableCapacityMeals} open capacity at ${secondCandidate.estimatedTravelMinutes} min ETA.`
          : "No backup eligible NGOs within safe-use buffer.",
        events: [
          {
            id: `evt-${id}-1`,
            listingId: id,
            timestampLabel: "T+00:00",
            eventType: "listing_created",
            title: `Listing published (${newListing.estimatedMeals} portions)`,
            detail: `${newListing.donorName} confirmed structured food & safety checklist.`,
          },
          {
            id: `evt-${id}-2`,
            listingId: id,
            timestampLabel: "T+00:01",
            eventType: "ngos_ranked",
            title: `${eligible.length} eligible NGOs ranked`,
            detail:
              eligible.length > 0
                ? `Top match: ${eligible[0].ngoName} (${eligible[0].overallScore}/100).`
                : "No eligible NGOs matched safe-use and capacity rules.",
          },
          ...(firstCandidate
            ? [
                {
                  id: `evt-${id}-3`,
                  listingId: id,
                  timestampLabel: "T+00:02",
                  eventType: "offer_dispatched" as const,
                  ngoId: firstCandidate.ngoId,
                  ngoName: firstCandidate.ngoName,
                  title: `Offer dispatched to NGO #1: ${firstCandidate.ngoName}`,
                  detail:
                    "8-minute confirmation countdown active before automatic escalation.",
                },
              ]
            : []),
        ],
      };

      return {
        ...prev,
        listings: [
          newListing,
          ...prev.listings,
        ].map((l) =>
          l.id === id && eligible.length === 0 ? { ...l, status: "available" } : l
        ),
        offers: [...generatedOffers, ...prev.offers],
        escalations: {
          ...prev.escalations,
          [id]: workflow,
        },
      };
    });

    return newListing;
  }, []);

  const acceptOffer = useCallback((offerId: string): ActionResult => {
    let outcome: ActionResult = { ok: false, message: "Offer not found." };

    setState((prev) => {
      const target = prev.offers.find((o) => o.id === offerId);
      if (!target) return prev;

      const alreadyAccepted = prev.offers.some(
        (o) =>
          o.listingId === target.listingId &&
          o.status === "accepted" &&
          o.id !== offerId
      );
      if (alreadyAccepted) {
        outcome = {
          ok: false,
          message:
            "Another NGO has already accepted this listing in the demo simulation.",
        };
        return prev;
      }

      const listing = prev.listings.find((l) => l.id === target.listingId);
      const ngo = prev.ngos.find((n) => n.id === target.ngoId);
      if (!listing || !ngo) return prev;

      const updatedOffers = prev.offers.map((o) => {
        if (o.id === offerId) {
          return {
            ...o,
            status: "accepted" as const,
            notes: `Accepted by ${ngo.name}; volunteer dispatch initiated.`,
          };
        }
        if (o.listingId === target.listingId && (o.status === "pending" || o.status === "recommended")) {
          return {
            ...o,
            status: "declined" as const,
            notes: "Superseded when another NGO accepted this batch.",
          };
        }
        return o;
      });

      const updatedListings = prev.listings.map((l) =>
        l.id === listing.id ? { ...l, status: "pickup_scheduled" as const } : l
      );

      const pickupExists = prev.pickups.some((p) => p.listingId === listing.id);
      const donorOtp = listing.donorOtp ?? makeSixDigitCode(31);
      const ngoOtp = listing.ngoOtp ?? makeSixDigitCode(79);
      const newPickup: Pickup | null = pickupExists
        ? null
        : {
            id: `pkp-${Date.now().toString(36)}`,
            offerId: target.id,
            listingId: listing.id,
            listingTitle: listing.title,
            donorName: listing.donorName,
            donorAddress: listing.pickupAddress,
            ngoName: ngo.name,
            ngoAddress: ngo.address,
            courierName: "Rohan Patel",
            courierPhone: "+91 98253 77341",
            vehicleLabel:
              listing.storage === "chilled"
                ? "Van #02 — Refrigerated"
                : "Van #04 — Dual-Zone Thermal",
            temperatureMode:
              listing.storage === "chilled" ? "refrigerated" : "insulated_hot",
            recordedTempCelsius: listing.storage === "chilled" ? 3.4 : 66.5,
            distanceKm: target.distanceKm,
            etaMinutes: Math.max(6, Math.round(target.distanceKm * 3.8 + 2)),
            scheduledWindowStart: listing.pickupWindowStart,
            scheduledWindowEnd: listing.pickupWindowEnd,
            estimatedMeals: listing.estimatedMeals,
            status: "driver_assigned",
            instructions:
              listing.pickupInstructions ??
              "Collect sealed trays and verify both 6-digit OTP checkpoints.",
            checkpoints: [
              {
                id: "cp-1",
                label: "Volunteer assigned",
                timestamp: nowTimeLabel(),
                completed: true,
              },
              {
                id: "cp-2",
                label: "Donor Pickup OTP verified",
                timestamp: null,
                completed: false,
              },
              {
                id: "cp-3",
                label: "NGO Delivery OTP & photo proof",
                timestamp: null,
                completed: false,
              },
            ],
            deliveryProof: {
              pickupOtpCode: donorOtp,
              pickupVerifiedAt: null,
              deliveryOtpCode: ngoOtp,
              deliveryVerifiedAt: null,
              photoDataUrl: null,
              photoFileName: null,
              notes: "",
            },
          };

      const existingEsc = prev.escalations[listing.id];
      const nextEscalation: EscalationWorkflowState = existingEsc
        ? {
            ...existingEsc,
            status: "accepted",
            currentNgoId: ngo.id,
            currentNgoName: ngo.name,
            remainingOfferSeconds: 0,
            events: [
              ...existingEsc.events,
              {
                id: `evt-${listing.id}-acc-${Date.now()}`,
                listingId: listing.id,
                timestampLabel: nowTimeLabel(),
                eventType: "offer_accepted",
                ngoId: ngo.id,
                ngoName: ngo.name,
                title: `Offer accepted by ${ngo.name}`,
                detail:
                  "Competing offers locked automatically; volunteer courier dispatched.",
              },
            ],
          }
        : {
            listingId: listing.id,
            status: "accepted",
            currentRankIndex: 0,
            currentNgoId: ngo.id,
            currentNgoName: ngo.name,
            offerTimeoutSeconds: 480,
            remainingOfferSeconds: 0,
            candidateNgoIds: [ngo.id],
            nextCandidateReason: "Accepted directly by verified NGO.",
            events: [
              {
                id: `evt-${listing.id}-acc-${Date.now()}`,
                listingId: listing.id,
                timestampLabel: nowTimeLabel(),
                eventType: "offer_accepted",
                ngoId: ngo.id,
                ngoName: ngo.name,
                title: `Offer accepted by ${ngo.name}`,
                detail: "Volunteer pickup task created.",
              },
            ],
          };

      outcome = {
        ok: true,
        message: `Offer accepted for ${ngo.name}. Pickup assigned to Rohan Patel.`,
      };

      return {
        ...prev,
        offers: updatedOffers,
        listings: updatedListings,
        pickups: newPickup ? [newPickup, ...prev.pickups] : prev.pickups,
        escalations: {
          ...prev.escalations,
          [listing.id]: nextEscalation,
        },
      };
    });

    return outcome;
  }, []);

  const advanceEscalation = useCallback((listingId: string): ActionResult => {
    let outcome: ActionResult = {
      ok: false,
      message: "No active escalation workflow for this listing.",
    };

    setState((prev) => {
      const listing = prev.listings.find((l) => l.id === listingId);
      const workflow = prev.escalations[listingId];
      if (!listing || !workflow) return prev;

      if (workflow.status === "accepted") {
        outcome = { ok: false, message: "An NGO has already accepted this rescue." };
        return prev;
      }

      const nextIndex = workflow.currentRankIndex + 1;
      const previousNgoName = workflow.currentNgoName ?? "Previous NGO";
      const nextNgoId = workflow.candidateNgoIds[nextIndex] ?? null;
      const nextNgo = nextNgoId
        ? prev.ngos.find((n) => n.id === nextNgoId) ?? null
        : null;

      if (!nextNgo) {
        const exhausted: EscalationWorkflowState = {
          ...workflow,
          status: "exhausted",
          remainingOfferSeconds: 0,
          events: [
            ...workflow.events,
            {
              id: `evt-${listingId}-exp-${Date.now()}`,
              listingId,
              timestampLabel: nowTimeLabel(),
              eventType: "timeout_expired",
              title: `${previousNgoName} timed out — no further NGOs available`,
              detail:
                "All eligible NGOs inside the safe-use buffer have been exhausted.",
            },
          ],
        };
        outcome = {
          ok: false,
          message: "No remaining eligible NGOs inside the safe-use buffer.",
        };
        return {
          ...prev,
          escalations: { ...prev.escalations, [listingId]: exhausted },
        };
      }

      const updatedOffers = prev.offers.map((o) => {
        if (o.listingId === listingId && o.ngoId === workflow.currentNgoId && o.status === "pending") {
          return {
            ...o,
            status: "expired" as const,
            notes: "8-minute SLA timed out; offer escalated automatically.",
          };
        }
        if (o.listingId === listingId && o.ngoId === nextNgo.id) {
          return {
            ...o,
            status: "pending" as const,
            notes: "Escalated offer active — awaiting NGO confirmation.",
          };
        }
        return o;
      });

      const hasOfferForNext = updatedOffers.some(
        (o) => o.listingId === listingId && o.ngoId === nextNgo.id
      );

      const addedOffer: RescueOffer | null = hasOfferForNext
        ? null
        : {
            id: `ofr-${listingId}-esc-${nextIndex + 1}`,
            listingId,
            listingTitle: listing.title,
            donorName: listing.donorName,
            ngoId: nextNgo.id,
            ngoName: nextNgo.name,
            requestedMeals: listing.estimatedMeals,
            proposedPickupTime: listing.pickupWindowStart,
            distanceKm: nextNgo.distanceKmFromHub ?? 2.4,
            aiMatchScore: 91.8,
            matchFactors: [
              { label: `District (${nextNgo.district})`, score: 92 },
              {
                label: `Capacity (${nextNgo.dailyMealCapacity - nextNgo.currentDemandMeals} open)`,
                score: 95,
              },
              {
                label: `SLA history (${nextNgo.acceptanceRatePercent ?? 90}%)`,
                score: nextNgo.acceptanceRatePercent ?? 90,
              },
            ],
            status: "pending",
            notes: "Escalated automatically after NGO #1 SLA timeout.",
            createdAt: new Date().toISOString(),
          };

      const followingNgoId = workflow.candidateNgoIds[nextIndex + 1];
      const followingNgo = followingNgoId
        ? prev.ngos.find((n) => n.id === followingNgoId)
        : null;

      const updatedWorkflow: EscalationWorkflowState = {
        ...workflow,
        status: "escalated",
        currentRankIndex: nextIndex,
        currentNgoId: nextNgo.id,
        currentNgoName: nextNgo.name,
        remainingOfferSeconds: 480,
        nextCandidateReason: followingNgo
          ? `Backup candidate: ${followingNgo.name} (${followingNgo.district}) ready on standby.`
          : "Final eligible NGO within the remaining safe-use safety buffer.",
        events: [
          ...workflow.events,
          {
            id: `evt-${listingId}-to-${Date.now()}`,
            listingId,
            timestampLabel: `T+${String((nextIndex) * 8).padStart(2, "0")}:00`,
            eventType: "timeout_expired",
            ngoId: workflow.currentNgoId ?? undefined,
            ngoName: previousNgoName,
            title: `${previousNgoName} missed response timeout`,
            detail: "Offer locked cleanly to prevent duplicate claims.",
          },
          {
            id: `evt-${listingId}-esc-${Date.now() + 1}`,
            listingId,
            timestampLabel: `T+${String((nextIndex) * 8).padStart(2, "0")}:01`,
            eventType: "offer_escalated",
            ngoId: nextNgo.id,
            ngoName: nextNgo.name,
            title: `Escalated to NGO #${nextIndex + 1}: ${nextNgo.name}`,
            detail: workflow.nextCandidateReason,
          },
        ],
      };

      outcome = {
        ok: true,
        message: `Escalated offer from ${previousNgoName} to ${nextNgo.name}.`,
      };

      return {
        ...prev,
        offers: addedOffer ? [addedOffer, ...updatedOffers] : updatedOffers,
        escalations: {
          ...prev.escalations,
          [listingId]: updatedWorkflow,
        },
      };
    });

    return outcome;
  }, []);

  const declineOffer = useCallback(
    (offerId: string): ActionResult => {
      const offer = state.offers.find((o) => o.id === offerId);
      if (!offer) return { ok: false, message: "Offer not found." };
      const res = advanceEscalation(offer.listingId);
      if (res.ok) return res;

      setState((prev) => ({
        ...prev,
        offers: prev.offers.map((o) =>
          o.id === offerId
            ? { ...o, status: "declined", notes: "Declined by NGO coordinator." }
            : o
        ),
      }));
      return { ok: true, message: "Offer declined." };
    },
    [advanceEscalation, state.offers]
  );

  const claimPickup = useCallback((pickupId: string): ActionResult => {
    setState((prev) => ({
      ...prev,
      pickups: prev.pickups.map((p) =>
        p.id === pickupId
          ? {
              ...p,
              courierName: prev.activeUser.name,
              status: "en_route_donor",
            }
          : p
      ),
    }));
    return { ok: true, message: "Pickup route claimed in demo dispatch." };
  }, []);

  const verifyPickupOtp = useCallback(
    (pickupId: string, code: string): ActionResult => {
      const trimmed = code.trim();
      const target = state.pickups.find((p) => p.id === pickupId);
      if (!target) return { ok: false, message: "Pickup record not found." };

      const expected = target.deliveryProof?.pickupOtpCode ?? "482916";
      if (trimmed.length !== 6) {
        return { ok: false, message: "Enter the 6-digit Donor Pickup OTP." };
      }
      if (trimmed !== expected) {
        return {
          ok: false,
          message: `OTP mismatch in prototype check (expected demo code ${expected}).`,
        };
      }

      const timestamp = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        pickups: prev.pickups.map((p) =>
          p.id === pickupId
            ? {
                ...p,
                status: "in_transit_ngo",
                checkpoints: p.checkpoints.map((cp) =>
                  cp.id === "cp-2"
                    ? { ...cp, completed: true, timestamp }
                    : cp
                ),
                deliveryProof: {
                  pickupOtpCode: expected,
                  pickupVerifiedAt: timestamp,
                  deliveryOtpCode: p.deliveryProof?.deliveryOtpCode ?? "915402",
                  deliveryVerifiedAt: p.deliveryProof?.deliveryVerifiedAt ?? null,
                  photoDataUrl: p.deliveryProof?.photoDataUrl ?? null,
                  photoFileName: p.deliveryProof?.photoFileName ?? null,
                  notes: p.deliveryProof?.notes ?? "",
                },
              }
            : p
        ),
      }));

      return {
        ok: true,
        message: `Donor Pickup OTP verified at ${timestamp} (prototype).`,
      };
    },
    [state.pickups]
  );

  const verifyDeliveryWithProof = useCallback(
    (
      pickupId: string,
      code: string,
      photoDataUrl: string | null,
      photoFileName: string | null,
      notes = ""
    ): ActionResult => {
      const trimmed = code.trim();
      const target = state.pickups.find((p) => p.id === pickupId);
      if (!target) return { ok: false, message: "Pickup record not found." };
      if (!target.deliveryProof?.pickupVerifiedAt) {
        return {
          ok: false,
          message: "Complete Donor Pickup OTP verification before delivery.",
        };
      }

      const expected = target.deliveryProof?.deliveryOtpCode ?? "915402";
      if (trimmed.length !== 6) {
        return { ok: false, message: "Enter the 6-digit NGO Delivery OTP." };
      }
      if (trimmed !== expected) {
        return {
          ok: false,
          message: `Delivery OTP mismatch in prototype check (expected demo code ${expected}).`,
        };
      }
      if (!photoDataUrl) {
        return {
          ok: false,
          message: "Attach a delivery photo proof preview before completing.",
        };
      }

      const timestamp = nowTimeLabel();
      setState((prev) => {
        const listing = prev.listings.find((l) => l.id === target.listingId);
        const addedWeight = listing?.quantityKg ?? Math.round(target.estimatedMeals * 0.34);

        return {
          ...prev,
          pickups: prev.pickups.map((p) =>
            p.id === pickupId
              ? {
                  ...p,
                  status: "delivered",
                  etaMinutes: 0,
                  checkpoints: p.checkpoints.map((cp) =>
                    cp.id === "cp-3"
                      ? { ...cp, completed: true, timestamp }
                      : cp
                  ),
                  deliveryProof: {
                    pickupOtpCode: p.deliveryProof?.pickupOtpCode ?? "482916",
                    pickupVerifiedAt:
                      p.deliveryProof?.pickupVerifiedAt ?? timestamp,
                    deliveryOtpCode: expected,
                    deliveryVerifiedAt: timestamp,
                    photoDataUrl,
                    photoFileName,
                    notes: notes.trim() || "Verified at NGO receiving desk.",
                  },
                }
              : p
          ),
          listings: prev.listings.map((l) =>
            l.id === target.listingId ? { ...l, status: "rescued" } : l
          ),
          completedImpactBonus: {
            meals: prev.completedImpactBonus.meals + target.estimatedMeals,
            weightKg: Number(
              (prev.completedImpactBonus.weightKg + addedWeight).toFixed(1)
            ),
            pickups: prev.completedImpactBonus.pickups + 1,
          },
        };
      });

      return {
        ok: true,
        message: `Delivery verified at ${timestamp}. Impact ledger updated.`,
      };
    },
    [state.pickups]
  );

  const reviewNgoVerification = useCallback(
    (ngoId: string, decision: VerificationStatus, note: string) => {
      setState((prev) => {
        const ngo = prev.ngos.find((n) => n.id === ngoId);
        if (!ngo) return prev;
        const record: AdminReviewRecord = {
          id: `rev-${Date.now().toString(36)}`,
          ngoId,
          ngoName: ngo.name,
          decision,
          reviewerName: prev.activeUser.name,
          timestamp: nowTimeLabel(),
          note: note.trim() || `Status changed to ${decision}`,
        };
        return {
          ...prev,
          ngos: prev.ngos.map((n) =>
            n.id === ngoId
              ? { ...n, verificationStatus: decision, reviewNote: record.note }
              : n
          ),
          adminReviews: [record, ...prev.adminReviews],
        };
      });
    },
    []
  );

  const updateListingFlag = useCallback(
    (listingId: string, flaggedReason: string | null) => {
      setState((prev) => ({
        ...prev,
        listings: prev.listings.map((l) =>
          l.id === listingId ? { ...l, flaggedReason } : l
        ),
      }));
    },
    []
  );

  const resetDemoData = useCallback(() => {
    const fresh = createFreshState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const value = useMemo<DemoStoreContextValue>(
    () => ({
      ...state,
      signInAsRole,
      createListing,
      acceptOffer,
      declineOffer,
      advanceEscalation,
      claimPickup,
      verifyPickupOtp,
      verifyDeliveryWithProof,
      reviewNgoVerification,
      updateListingFlag,
      resetDemoData,
    }),
    [
      state,
      signInAsRole,
      createListing,
      acceptOffer,
      declineOffer,
      advanceEscalation,
      claimPickup,
      verifyPickupOtp,
      verifyDeliveryWithProof,
      reviewNgoVerification,
      updateListingFlag,
      resetDemoData,
    ]
  );

  return (
    <DemoStoreContext.Provider value={value}>
      {children}
    </DemoStoreContext.Provider>
  );
}

export function useFoodRescueStore(): DemoStoreContextValue {
  const ctx = useContext(DemoStoreContext);
  if (!ctx) {
    throw new Error("useFoodRescueStore must be used inside DemoStoreProvider");
  }
  return ctx;
}
