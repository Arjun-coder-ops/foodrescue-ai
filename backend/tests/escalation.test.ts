import assert from "node:assert/strict";
import http from "node:http";
import { beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { loadEnv } from "../src/config/env.js";
import type { FoodListing, ListingStatus } from "../src/modules/listings/listing.types.js";
import {
  createEscalationService,
  type EscalationLogger,
  type EscalationRepository,
} from "../src/modules/matching/escalation.service.js";
import { createEscalationWorker } from "../src/modules/matching/escalation.worker.js";
import {
  createMatchingService,
  type CreateCandidateOffersOptions,
  type CreateOfferPersistenceItem,
  type MatchingRepository,
} from "../src/modules/matching/matching.service.js";
import type {
  DonorOfferView,
  FoodOffer,
  NgoOfferView,
  OfferStatus,
} from "../src/modules/matching/matching.types.js";
import { stripInternalReviewFields, type NgoRepository } from "../src/modules/ngos/ngo.service.js";
import type { AdminNgoReviewProfile } from "../src/modules/ngos/ngo.types.js";
import { createServerLifecycle } from "../src/config/lifecycle.js";
import { ApiError } from "../src/utils/apiError.js";

function createTestLogger(): {
  logger: EscalationLogger;
  infos: Array<Record<string, unknown>>;
  errors: Array<Record<string, unknown>>;
} {
  const infos: Array<Record<string, unknown>> = [];
  const errors: Array<Record<string, unknown>> = [];

  return {
    infos,
    errors,
    logger: {
      info(msg: string) {
        try {
          infos.push(JSON.parse(msg) as Record<string, unknown>);
        } catch {
          infos.push({ raw: msg });
        }
      },
      warn(msg: string) {
        infos.push({ warn: msg });
      },
      error(msg: string) {
        try {
          errors.push(JSON.parse(msg) as Record<string, unknown>);
        } catch {
          errors.push({ raw: msg });
        }
      },
    },
  };
}

class InMemoryEscalationHarness {
  listings = new Map<string, FoodListing>();
  offers = new Map<string, FoodOffer>();
  ngos = new Map<string, AdminNgoReviewProfile>();
  now: Date;
  // Optional hook to simulate a race right before conditional expiration
  beforeExpirePendingHook?: () => void;

  constructor(initialNow = new Date("2026-12-20T10:00:00.000Z")) {
    this.now = initialNow;
  }

  seedListing(listing: FoodListing): void {
    this.listings.set(listing.id, { ...listing });
  }

  seedOffer(offer: FoodOffer): void {
    this.offers.set(offer.id, { ...offer });
  }

  seedNgo(ngo: AdminNgoReviewProfile): void {
    this.ngos.set(ngo.id, { ...ngo });
  }

  getOffersForListing(listingId: string): FoodOffer[] {
    return Array.from(this.offers.values())
      .filter((o) => o.listingId === listingId)
      .sort((a, b) => a.rank - b.rank)
      .map((o) => ({ ...o }));
  }

  createNgoRepo(): NgoRepository {
    return {
      async createWithUserSync() {
        throw new Error("Unused");
      },
      findByUserId: async (userId) => {
        for (const n of this.ngos.values()) {
          if (n.userId === userId) return { ...n };
        }
        return null;
      },
      findById: async (id) => {
        const found = this.ngos.get(id);
        return found ? { ...found } : null;
      },
      async updateOwnProfileWithUserSync() {
        return null;
      },
      async resubmitForVerificationWithUserSync() {
        return null;
      },
      async findVerifiedDirectory() {
        return { items: [], total: 0 };
      },
      findVerifiedById: async (id) => {
        const found = this.ngos.get(id);
        return found && found.verificationStatus === "verified"
          ? stripInternalReviewFields(found)
          : null;
      },
      async findManyForAdmin() {
        return { items: [], total: 0 };
      },
      async approveWithUserSync() {
        return null;
      },
      async rejectWithUserSync() {
        return null;
      },
    };
  }

  createMatchingRepo(): MatchingRepository {
    return {
      findEligibleNgoCandidatesNearPoint: async () => [],
      findListingById: async (listingId) => {
        const found = this.listings.get(listingId);
        return found ? { ...found } : null;
      },
      findOffersByListingId: async (listingId): Promise<DonorOfferView[]> =>
        this.getOffersForListing(listingId).map((o) => ({ ...o, ngo: null })),
      findOffersByNgoId: async (): Promise<{
        items: NgoOfferView[];
        total: number;
      }> => ({ items: [], total: 0 }),
      createCandidateOffers: async (
        _listingId: string,
        _items: Omit<CreateOfferPersistenceItem, "rank">[],
        _options: CreateCandidateOffersOptions
      ) => [],
      findOfferByIdAndNgoId: async ({ offerId, ngoId }) => {
        const found = this.offers.get(offerId);
        return found && found.ngoId === ngoId ? { ...found } : null;
      },
      markOfferExpiredIfPending: async ({ offerId, ngoId, now }) => {
        const found = this.offers.get(offerId);
        if (!found || found.ngoId !== ngoId || found.status !== "pending") {
          return null;
        }
        const updated: FoodOffer = {
          ...found,
          status: "expired",
          respondedAt: now,
          updatedAt: now,
        };
        this.offers.set(offerId, updated);
        return { ...updated };
      },
      acceptOfferAndReserveListing: async ({
        offerId,
        ngoId,
        listingId,
        now,
      }) => {
        const listing = this.listings.get(listingId);
        if (
          !listing ||
          listing.status !== "available" ||
          listing.safeUntil.getTime() <= now.getTime()
        ) {
          throw new ApiError(
            409,
            "Listing unavailable",
            "LISTING_NOT_AVAILABLE"
          );
        }
        const offer = this.offers.get(offerId);
        if (
          !offer ||
          offer.ngoId !== ngoId ||
          offer.status !== "pending" ||
          !offer.expiresAt ||
          offer.expiresAt.getTime() <= now.getTime()
        ) {
          throw new ApiError(409, "Offer not acceptable", "OFFER_NOT_ACCEPTABLE");
        }
        const updatedListing: FoodListing = {
          ...listing,
          status: "reserved",
          updatedAt: now,
        };
        this.listings.set(listingId, updatedListing);
        const accepted: FoodOffer = {
          ...offer,
          status: "accepted",
          respondedAt: now,
          updatedAt: now,
        };
        this.offers.set(offerId, accepted);
        for (const [id, other] of this.offers.entries()) {
          if (
            other.listingId === listingId &&
            id !== offerId &&
            (other.status === "pending" || other.status === "queued")
          ) {
            this.offers.set(id, {
              ...other,
              status: "cancelled",
              respondedAt: now,
              updatedAt: now,
            });
          }
        }
        return { offer: { ...accepted }, listing: { ...updatedListing } };
      },
      rejectOfferByNgo: async ({ offerId, ngoId, now }) => {
        const found = this.offers.get(offerId);
        if (
          !found ||
          found.ngoId !== ngoId ||
          found.status !== "pending" ||
          !found.expiresAt ||
          found.expiresAt.getTime() <= now.getTime()
        ) {
          return null;
        }
        const updated: FoodOffer = {
          ...found,
          status: "rejected",
          respondedAt: now,
          updatedAt: now,
        };
        this.offers.set(offerId, updated);
        return { ...updated };
      },
      activateNextQueuedOfferForListing: async () => null,
    };
  }

  createEscalationRepo(): EscalationRepository {
    return {
      findExpiredAvailableListings: async ({ now, limit }) =>
        Array.from(this.listings.values())
          .filter(
            (l) =>
              l.status === "available" &&
              l.safeUntil.getTime() <= now.getTime()
          )
          .sort((a, b) => a.safeUntil.getTime() - b.safeUntil.getTime())
          .slice(0, limit)
          .map((l) => ({ ...l })),

      expireListingAndOpenOffers: async ({ listingId, now }) => {
        const listing = this.listings.get(listingId);
        let listingExpired = false;
        if (
          listing &&
          listing.status === "available" &&
          listing.safeUntil.getTime() <= now.getTime()
        ) {
          this.listings.set(listingId, {
            ...listing,
            status: "expired",
            updatedAt: now,
          });
          listingExpired = true;
        }
        let offersExpiredCount = 0;
        for (const [id, offer] of this.offers.entries()) {
          if (
            offer.listingId === listingId &&
            (offer.status === "pending" || offer.status === "queued")
          ) {
            this.offers.set(id, {
              ...offer,
              status: "expired",
              respondedAt: now,
              updatedAt: now,
            });
            offersExpiredCount += 1;
          }
        }
        return { listingExpired, offersExpiredCount };
      },

      findTimedOutPendingOffers: async ({ now, limit }) =>
        Array.from(this.offers.values())
          .filter(
            (o) =>
              o.status === "pending" &&
              o.expiresAt !== null &&
              o.expiresAt.getTime() <= now.getTime()
          )
          .sort(
            (a, b) =>
              (a.expiresAt?.getTime() ?? 0) - (b.expiresAt?.getTime() ?? 0)
          )
          .slice(0, limit)
          .map((o) => ({ ...o })),

      expirePendingOfferIfTimedOut: async ({ offerId, now }) => {
        if (this.beforeExpirePendingHook) {
          this.beforeExpirePendingHook();
        }
        const offer = this.offers.get(offerId);
        if (
          !offer ||
          offer.status !== "pending" ||
          !offer.expiresAt ||
          offer.expiresAt.getTime() > now.getTime()
        ) {
          return null;
        }
        const updated: FoodOffer = {
          ...offer,
          status: "expired",
          respondedAt: now,
          updatedAt: now,
        };
        this.offers.set(offerId, updated);
        return { ...updated };
      },

      findListingIdsAwaitingActivation: async ({ limit }) => {
        const counts = new Map<string, { pending: number; queued: number }>();
        for (const offer of this.offers.values()) {
          if (offer.status !== "pending" && offer.status !== "queued") continue;
          const entry = counts.get(offer.listingId) ?? {
            pending: 0,
            queued: 0,
          };
          if (offer.status === "pending") entry.pending += 1;
          else entry.queued += 1;
          counts.set(offer.listingId, entry);
        }
        const ids: string[] = [];
        for (const [listingId, c] of counts.entries()) {
          if (c.pending === 0 && c.queued > 0) {
            ids.push(listingId);
            if (ids.length >= limit) break;
          }
        }
        return ids;
      },

      findListingById: async (listingId) => {
        const found = this.listings.get(listingId);
        return found ? { ...found } : null;
      },

      closeRemainingOffersForUnavailableListing: async ({
        listingId,
        targetStatus,
        now,
      }) => {
        let count = 0;
        for (const [id, offer] of this.offers.entries()) {
          if (
            offer.listingId === listingId &&
            (offer.status === "pending" || offer.status === "queued")
          ) {
            this.offers.set(id, {
              ...offer,
              status: targetStatus,
              respondedAt: now,
              updatedAt: now,
            });
            count += 1;
          }
        }
        return count;
      },

      findPendingOfferForListing: async (listingId) => {
        const found = Array.from(this.offers.values()).find(
          (o) => o.listingId === listingId && o.status === "pending"
        );
        return found ? { ...found } : null;
      },

      findNextQueuedOfferForListing: async (listingId) => {
        const found = Array.from(this.offers.values())
          .filter((o) => o.listingId === listingId && o.status === "queued")
          .sort((a, b) => a.rank - b.rank)[0];
        return found ? { ...found } : null;
      },

      expireQueuedOffer: async ({ offerId, now }) => {
        const found = this.offers.get(offerId);
        if (!found || found.status !== "queued") return null;
        const updated: FoodOffer = {
          ...found,
          status: "expired",
          respondedAt: now,
          updatedAt: now,
        };
        this.offers.set(offerId, updated);
        return { ...updated };
      },

      activateQueuedOfferIfAvailable: async ({
        listingId,
        offerId,
        now,
        expiresAt,
      }) => {
        const listing = this.listings.get(listingId);
        if (
          !listing ||
          listing.status !== "available" ||
          listing.safeUntil.getTime() <= now.getTime()
        ) {
          return null;
        }
        // Enforces partial unique index { listingId: 1 } (status: "pending")
        const alreadyPending = Array.from(this.offers.values()).some(
          (o) => o.listingId === listingId && o.status === "pending"
        );
        if (alreadyPending) {
          return null;
        }
        const queued = this.offers.get(offerId);
        if (!queued || queued.listingId !== listingId || queued.status !== "queued") {
          return null;
        }
        const activated: FoodOffer = {
          ...queued,
          status: "pending",
          offeredAt: now,
          expiresAt,
          respondedAt: null,
          updatedAt: now,
        };
        this.offers.set(offerId, activated);
        return { ...activated };
      },
    };
  }
}

function makeListing(
  now: Date,
  overrides: Partial<FoodListing> = {}
): FoodListing {
  return {
    id: new mongoose.Types.ObjectId().toString(),
    donorId: new mongoose.Types.ObjectId().toString(),
    foodName: "Evening Dal & Rice Trays",
    description: "Sealed stainless trays.",
    category: "cooked_meal",
    quantity: 100,
    quantityUnit: "plates",
    foodType: "vegetarian",
    preparedAt: new Date(now.getTime() - 20 * 60_000),
    safeUntil: new Date(now.getTime() + 180 * 60_000),
    pickupAddress: "Alkapuri Road, Vadodara",
    location: { type: "Point", coordinates: [73.1812, 22.3072] },
    images: [],
    status: "available",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeOffer(
  listing: FoodListing,
  rank: number,
  status: OfferStatus,
  overrides: Partial<FoodOffer> = {}
): FoodOffer {
  const now = listing.createdAt;
  return {
    id: new mongoose.Types.ObjectId().toString(),
    listingId: listing.id,
    ngoId: new mongoose.Types.ObjectId().toString(),
    donorId: listing.donorId,
    rank,
    matchScore: 95 - rank * 5,
    matchReasons: {
      distanceKm: 2,
      foodCompatibility: "Verified match",
      capacityFit: "Sufficient",
      remainingSafeMinutes: 180,
      heuristicNote: "Straight-line geographic distance used",
      breakdown: {
        proximityScore: 36,
        capacityScore: 25,
        safeWindowScore: 20,
        availabilityScore: 10,
      },
    },
    distanceKm: 2,
    estimatedTravelMinutes: null,
    status,
    offeredAt: status === "pending" ? now : null,
    respondedAt: null,
    expiresAt:
      status === "pending" ? new Date(now.getTime() + 5 * 60_000) : null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeVerifiedNgo(
  id: string,
  userId: string
): AdminNgoReviewProfile {
  const now = new Date();
  return {
    id,
    userId,
    organizationName: `NGO ${id.slice(-4)}`,
    registrationNumber: "REG-1",
    description: null,
    contactPerson: "Coordinator",
    contactPhone: "+91 98250 11420",
    contactEmail: null,
    addressLine: "18 Palace Road",
    city: "Vadodara",
    district: "Raopura",
    state: "Gujarat",
    postalCode: "390001",
    location: { type: "Point", coordinates: [73.19, 22.308] },
    acceptedFoodTypes: ["vegetarian"],
    maxMealCapacity: 200,
    operatingHours: null,
    operatingDays: [],
    isCurrentlyAccepting: true,
    verificationStatus: "verified",
    verificationNotes: null,
    verifiedAt: now,
    verifiedBy: new mongoose.Types.ObjectId().toString(),
    rejectedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

describe("Environment validation for ESCALATION_POLL_INTERVAL_MS", () => {
  it("defaults to 15000 ms and validates bounds", () => {
    assert.equal(loadEnv({}).escalation.pollIntervalMs, 15000);
    assert.equal(
      loadEnv({ ESCALATION_POLL_INTERVAL_MS: "5000" }).escalation.pollIntervalMs,
      5000
    );
    assert.throws(
      () => loadEnv({ ESCALATION_POLL_INTERVAL_MS: "200" }),
      /ESCALATION_POLL_INTERVAL_MS/
    );
  });
});

describe("Module 6: Escalation Service", () => {
  let harness: InMemoryEscalationHarness;

  beforeEach(() => {
    harness = new InMemoryEscalationHarness();
  });

  it("1. keeps pending offer active before deadline without extending its deadline on repeated polling", async () => {
    const listing = makeListing(harness.now);
    const offer1 = makeOffer(listing, 1, "pending");
    const offer2 = makeOffer(listing, 2, "queued");
    harness.seedListing(listing);
    harness.seedOffer(offer1);
    harness.seedOffer(offer2);

    const { logger } = createTestLogger();
    const service = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    // Advance 4m 59s (1 second before deadline)
    harness.now = new Date(harness.now.getTime() + 4 * 60_000 + 59_000);
    const summary = await service.runEscalationCycle();

    assert.equal(summary.expiredOffers, 0);
    assert.equal(summary.activatedOffers, 0);

    const offers = harness.getOffersForListing(listing.id);
    assert.equal(offers[0].status, "pending");
    assert.equal(
      offers[0].expiresAt?.getTime(),
      offer1.expiresAt?.getTime()
    );
    assert.equal(offers[1].status, "queued");
  });

  it("2, 3, 4 & 12. expires pending offer at exact deadline, activates next queued NGO with fresh 5-min deadline, and is idempotent on repeated polling", async () => {
    const listing = makeListing(harness.now);
    const offer1 = makeOffer(listing, 1, "pending");
    const offer2 = makeOffer(listing, 2, "queued");
    const offer3 = makeOffer(listing, 3, "queued");
    harness.seedListing(listing);
    harness.seedOffer(offer1);
    harness.seedOffer(offer2);
    harness.seedOffer(offer3);

    const { logger, infos } = createTestLogger();
    const service = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    // Advance to exact 5-minute deadline
    harness.now = new Date(offer1.expiresAt!.getTime());
    const summary1 = await service.runEscalationCycle();

    assert.equal(summary1.expiredOffers, 1);
    assert.equal(summary1.activatedOffers, 1);

    const offersAfter1 = harness.getOffersForListing(listing.id);
    assert.equal(offersAfter1[0].status, "expired");
    assert.equal(offersAfter1[0].respondedAt?.getTime(), harness.now.getTime());

    assert.equal(offersAfter1[1].status, "pending");
    assert.equal(offersAfter1[1].offeredAt?.getTime(), harness.now.getTime());
    assert.equal(
      offersAfter1[1].expiresAt?.getTime(),
      harness.now.getTime() + 5 * 60_000
    );
    assert.equal(offersAfter1[2].status, "queued");

    assert.ok(infos.some((e) => e.event === "offer_expired_timeout"));
    assert.ok(infos.some((e) => e.event === "next_queued_offer_activated"));

    // 12. Repeated polling right away does not duplicate or touch offers
    const summary2 = await service.runEscalationCycle();
    assert.equal(summary2.expiredOffers, 0);
    assert.equal(summary2.activatedOffers, 0);
    assert.equal(harness.getOffersForListing(listing.id).length, 3);
  });

  it("5. caps new offer deadline by listing.safeUntil", async () => {
    const listing = makeListing(harness.now, {
      safeUntil: new Date(harness.now.getTime() + 30 * 60_000),
    });
    const offer1 = makeOffer(listing, 1, "pending");
    const offer2 = makeOffer(listing, 2, "queued", { distanceKm: 1 });
    harness.seedListing(listing);
    harness.seedOffer(offer1);
    harness.seedOffer(offer2);

    const { logger } = createTestLogger();
    // Use 30-min response window while safeUntil has 25 min left (1km -> 23 min minSafe < 25 min)
    const service = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      responseWindowMinutes: 30,
      logger,
    });

    harness.now = new Date(offer1.expiresAt!.getTime());
    const summary = await service.runEscalationCycle();

    assert.equal(summary.activatedOffers, 1);
    const offers = harness.getOffersForListing(listing.id);
    assert.equal(offers[1].status, "pending");
    assert.equal(
      offers[1].expiresAt?.getTime(),
      listing.safeUntil.getTime()
    );
  });

  it("6. prevents activation when remaining safe time is insufficient for candidate distance", async () => {
    const listing = makeListing(harness.now, {
      // At T+5m, 30 min remain until safeUntil
      safeUntil: new Date(harness.now.getTime() + 35 * 60_000),
    });
    const offer1 = makeOffer(listing, 1, "pending", { distanceKm: 1 });
    // Far NGO: 10 km @ 20 km/h = 30 min travel + 20 min buffer = 50 min needed (> 30 min remaining)
    const farQueued = makeOffer(listing, 2, "queued", { distanceKm: 10 });
    // Close NGO: 1 km @ 20 km/h = 3 min travel + 20 min buffer = 23 min needed (< 30 min remaining)
    const closeQueued = makeOffer(listing, 3, "queued", { distanceKm: 1 });

    harness.seedListing(listing);
    harness.seedOffer(offer1);
    harness.seedOffer(farQueued);
    harness.seedOffer(closeQueued);

    const { logger, infos } = createTestLogger();
    const service = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    harness.now = new Date(offer1.expiresAt!.getTime());
    const summary = await service.runEscalationCycle();

    const offers = harness.getOffersForListing(listing.id);
    assert.equal(offers[0].status, "expired");
    assert.equal(offers[1].status, "expired"); // farQueued skipped & expired
    assert.equal(offers[2].status, "pending"); // closeQueued activated
    assert.equal(summary.activatedOffers, 1);
    assert.ok(
      infos.some(
        (e) => e.event === "queued_offer_expired_insufficient_safe_time"
      )
    );
  });

  it("7. rejection activates the next queued NGO during escalation cycle", async () => {
    const listing = makeListing(harness.now);
    const ngo1UserId = new mongoose.Types.ObjectId().toString();
    const ngo2UserId = new mongoose.Types.ObjectId().toString();
    const ngo1Id = new mongoose.Types.ObjectId().toString();
    const ngo2Id = new mongoose.Types.ObjectId().toString();

    harness.seedNgo(makeVerifiedNgo(ngo1Id, ngo1UserId));
    harness.seedNgo(makeVerifiedNgo(ngo2Id, ngo2UserId));

    const offer1 = makeOffer(listing, 1, "pending", { ngoId: ngo1Id });
    const offer2 = makeOffer(listing, 2, "queued", { ngoId: ngo2Id });
    harness.seedListing(listing);
    harness.seedOffer(offer1);
    harness.seedOffer(offer2);

    const matchingSvc = createMatchingService({
      checkDatabaseReady: () => true,
      ngoRepository: harness.createNgoRepo(),
      matchingRepository: harness.createMatchingRepo(),
      nowProvider: () => harness.now,
    });

    const { logger } = createTestLogger();
    const escalationSvc = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    const rejectResult = await matchingSvc.rejectOffer({
      userId: ngo1UserId,
      offerId: offer1.id,
    });
    assert.equal(rejectResult.offer.status, "rejected");

    const summary = await escalationSvc.runEscalationCycle();
    assert.equal(summary.activatedOffers, 1);

    const offers = harness.getOffersForListing(listing.id);
    assert.equal(offers[0].status, "rejected");
    assert.equal(offers[1].status, "pending");
  });

  it("8. accepted offer prevents further escalation", async () => {
    const listing = makeListing(harness.now);
    const ngo1UserId = new mongoose.Types.ObjectId().toString();
    const ngo1Id = new mongoose.Types.ObjectId().toString();
    harness.seedNgo(makeVerifiedNgo(ngo1Id, ngo1UserId));

    const offer1 = makeOffer(listing, 1, "pending", { ngoId: ngo1Id });
    const offer2 = makeOffer(listing, 2, "queued");
    harness.seedListing(listing);
    harness.seedOffer(offer1);
    harness.seedOffer(offer2);

    const matchingSvc = createMatchingService({
      checkDatabaseReady: () => true,
      ngoRepository: harness.createNgoRepo(),
      matchingRepository: harness.createMatchingRepo(),
      nowProvider: () => harness.now,
    });

    const { logger } = createTestLogger();
    const escalationSvc = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    await matchingSvc.acceptOffer({ userId: ngo1UserId, offerId: offer1.id });

    harness.now = new Date(harness.now.getTime() + 10 * 60_000);
    const summary = await escalationSvc.runEscalationCycle();

    assert.equal(summary.activatedOffers, 0);
    assert.equal(summary.expiredOffers, 0);
    const offers = harness.getOffersForListing(listing.id);
    assert.equal(offers[0].status, "accepted");
    assert.equal(offers[1].status, "cancelled");
  });

  it("9. stops escalation and closes queued offers when listing is reserved, cancelled, collected, or expired", async () => {
    const unavailableStatuses: ListingStatus[] = [
      "reserved",
      "cancelled",
      "collected",
      "expired",
    ];
    const { logger, infos } = createTestLogger();
    const service = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    for (const status of unavailableStatuses) {
      const listing = makeListing(harness.now, { status });
      const queuedOffer = makeOffer(listing, 2, "queued");
      harness.seedListing(listing);
      harness.seedOffer(queuedOffer);

      const result = await service.escalateListing(listing.id);
      assert.equal(result.outcome, "listing_unavailable");

      const updatedOffers = harness.getOffersForListing(listing.id);
      assert.equal(
        updatedOffers[0].status,
        status === "expired" ? "expired" : "cancelled"
      );
    }

    assert.ok(
      infos.some((e) => e.event === "escalation_stopped_listing_unavailable")
    );
  });

  it("10. handles no remaining queued candidates cleanly", async () => {
    const listing = makeListing(harness.now);
    const offer1 = makeOffer(listing, 1, "pending");
    harness.seedListing(listing);
    harness.seedOffer(offer1);

    const { logger, infos } = createTestLogger();
    const service = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    harness.now = new Date(offer1.expiresAt!.getTime());
    const summary = await service.runEscalationCycle();

    assert.equal(summary.expiredOffers, 1);
    assert.equal(summary.activatedOffers, 0);
    assert.equal(summary.exhaustedListings, 1);
    assert.equal(harness.getOffersForListing(listing.id)[0].status, "expired");
    assert.ok(infos.some((e) => e.event === "no_queued_candidates_remaining"));
  });

  it("11. expires listing and all remaining pending & queued candidates when safeUntil elapses", async () => {
    const listing = makeListing(harness.now, {
      safeUntil: new Date(harness.now.getTime() + 60 * 60_000),
    });
    const offer1 = makeOffer(listing, 1, "pending", {
      expiresAt: new Date(harness.now.getTime() + 60 * 60_000),
    });
    const offer2 = makeOffer(listing, 2, "queued");
    harness.seedListing(listing);
    harness.seedOffer(offer1);
    harness.seedOffer(offer2);

    const { logger, infos } = createTestLogger();
    const service = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    harness.now = new Date(listing.safeUntil.getTime());
    const summary = await service.runEscalationCycle();

    assert.equal(summary.expiredListings, 1);
    assert.equal(summary.expiredOffers, 2);
    assert.equal(summary.activatedOffers, 0);
    assert.equal(harness.listings.get(listing.id)?.status, "expired");

    const offers = harness.getOffersForListing(listing.id);
    assert.equal(offers[0].status, "expired");
    assert.equal(offers[1].status, "expired");
    assert.ok(infos.some((e) => e.event === "listing_safe_window_expired"));
  });

  it("13. concurrent activation attempts cannot create two pending offers", async () => {
    const listing = makeListing(harness.now);
    const offer1 = makeOffer(listing, 1, "rejected");
    const offer2 = makeOffer(listing, 2, "queued");
    const offer3 = makeOffer(listing, 3, "queued");
    harness.seedListing(listing);
    harness.seedOffer(offer1);
    harness.seedOffer(offer2);
    harness.seedOffer(offer3);

    const { logger } = createTestLogger();
    const service = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    const [resA, resB] = await Promise.all([
      service.escalateListing(listing.id),
      service.escalateListing(listing.id),
    ]);

    const pendingOffers = harness
      .getOffersForListing(listing.id)
      .filter((o) => o.status === "pending");
    assert.equal(pendingOffers.length, 1);
    assert.ok(
      [resA.outcome, resB.outcome].includes("activated") &&
        ([resA.outcome, resB.outcome].includes("already_has_pending_offer") ||
          [resA.outcome, resB.outcome].filter((o) => o === "activated")
            .length === 1)
    );
  });

  it("14. acceptance racing with expiration preserves a valid final state without overwriting accepted offer", async () => {
    const listing = makeListing(harness.now);
    const ngo1UserId = new mongoose.Types.ObjectId().toString();
    const ngo1Id = new mongoose.Types.ObjectId().toString();
    harness.seedNgo(makeVerifiedNgo(ngo1Id, ngo1UserId));

    const offer1 = makeOffer(listing, 1, "pending", { ngoId: ngo1Id });
    const offer2 = makeOffer(listing, 2, "queued");
    harness.seedListing(listing);
    harness.seedOffer(offer1);
    harness.seedOffer(offer2);

    const matchingSvc = createMatchingService({
      checkDatabaseReady: () => true,
      ngoRepository: harness.createNgoRepo(),
      matchingRepository: harness.createMatchingRepo(),
      nowProvider: () => harness.now,
    });

    const { logger } = createTestLogger();
    const escalationSvc = createEscalationService({
      checkDatabaseReady: () => true,
      repository: harness.createEscalationRepo(),
      nowProvider: () => harness.now,
      logger,
    });

    // Simulate NGO accepting right before expiration conditional update commits
    const acceptTime = new Date(offer1.expiresAt!.getTime() - 100);
    harness.now = new Date(offer1.expiresAt!.getTime());
    harness.beforeExpirePendingHook = () => {
      // Simulate acceptance having already committed at acceptTime
      const cur = harness.offers.get(offer1.id)!;
      if (cur.status === "pending") {
        harness.offers.set(offer1.id, {
          ...cur,
          status: "accepted",
          respondedAt: acceptTime,
        });
        harness.listings.set(listing.id, {
          ...listing,
          status: "reserved",
        });
        harness.offers.set(offer2.id, {
          ...offer2,
          status: "cancelled",
          respondedAt: acceptTime,
        });
      }
    };

    const summary = await escalationSvc.runEscalationCycle();
    assert.equal(summary.expiredOffers, 0);
    assert.equal(summary.activatedOffers, 0);
    assert.equal(harness.offers.get(offer1.id)?.status, "accepted");
    assert.equal(harness.offers.get(offer2.id)?.status, "cancelled");
    assert.equal(harness.listings.get(listing.id)?.status, "reserved");

    // Reverse race: once expired, NGO acceptance is rejected with 409
    const listing2 = makeListing(harness.now);
    const offer2_1 = makeOffer(listing2, 1, "pending", { ngoId: ngo1Id });
    harness.seedListing(listing2);
    harness.seedOffer(offer2_1);
    harness.beforeExpirePendingHook = undefined;

    harness.now = new Date(offer2_1.expiresAt!.getTime());
    await escalationSvc.runEscalationCycle();

    await assert.rejects(
      () => matchingSvc.acceptOffer({ userId: ngo1UserId, offerId: offer2_1.id }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409
    );
  });
});

describe("Module 6: Escalation Worker & Server Lifecycle", () => {
  it("15 & 17. prevents overlapping polling executions and logs worker failures without crashing", async () => {
    const { logger, errors } = createTestLogger();

    let releaseFirstCycle!: () => void;
    const firstCycleGate = new Promise<void>((resolve) => {
      releaseFirstCycle = resolve;
    });
    let callCount = 0;

    const worker = createEscalationWorker({
      pollIntervalMs: 1000,
      logger,
      runCycle: async () => {
        callCount += 1;
        if (callCount === 1) {
          await firstCycleGate;
          return {
            skipped: false,
            expiredListings: 0,
            expiredOffers: 0,
            activatedOffers: 0,
            cancelledOffersForUnavailableListings: 0,
            exhaustedListings: 0,
          };
        }
        throw new Error("Simulated transient MongoDB timeout");
      },
    });

    const firstRun = worker.runOnce();
    assert.equal(worker.isCycleInFlight(), true);

    // Overlapping poll returns null immediately without launching a second cycle
    const overlappingResult = await worker.runOnce();
    assert.equal(overlappingResult, null);
    assert.equal(callCount, 1);

    releaseFirstCycle();
    await firstRun;
    assert.equal(worker.isCycleInFlight(), false);

    // Second run throws inside runCycle -> caught and logged, does not throw
    const failedResult = await worker.runOnce();
    assert.equal(failedResult, null);
    assert.equal(errors.length, 1);
    assert.equal(errors[0].event, "worker_poll_failed");
  });

  it("16. starts worker only after database connection succeeds, prevents duplicate instances, and stops cleanly on shutdown", async () => {
    const { logger } = createTestLogger();
    const callOrder: string[] = [];

    // Case A: DB connection fails -> worker never starts
    const workerNotConnected = createEscalationWorker({
      pollIntervalMs: 15000,
      logger,
      runCycle: async () => ({
        skipped: false,
        expiredListings: 0,
        expiredOffers: 0,
        activatedOffers: 0,
        cancelledOffersForUnavailableListings: 0,
        exhaustedListings: 0,
      }),
    });

    const fakeServer = {} as http.Server;
    const lifecycleNoDb = createServerLifecycle({
      connectDb: async () => false,
      disconnectDb: async () => {},
      startHttpServer: async () => fakeServer,
      closeHttpServer: async () => {},
      worker: workerNotConnected,
    });

    const startResNoDb = await lifecycleNoDb.start();
    assert.equal(startResNoDb.dbConnected, false);
    assert.equal(startResNoDb.workerStarted, false);
    assert.equal(workerNotConnected.isRunning(), false);
    await lifecycleNoDb.shutdown();

    // Case B: DB connection succeeds -> worker starts once, stops before DB disconnect
    const workerConnected = createEscalationWorker({
      pollIntervalMs: 15000,
      logger,
      runCycle: async () => ({
        skipped: false,
        expiredListings: 0,
        expiredOffers: 0,
        activatedOffers: 0,
        cancelledOffersForUnavailableListings: 0,
        exhaustedListings: 0,
      }),
    });

    const originalStop = workerConnected.stop.bind(workerConnected);
    workerConnected.stop = async () => {
      callOrder.push("worker_stop");
      await originalStop();
    };

    const lifecycleWithDb = createServerLifecycle({
      connectDb: async () => {
        callOrder.push("connect_db");
        return true;
      },
      disconnectDb: async () => {
        callOrder.push("disconnect_db");
      },
      startHttpServer: async () => {
        callOrder.push("start_http");
        return fakeServer;
      },
      closeHttpServer: async () => {
        callOrder.push("close_http");
      },
      worker: workerConnected,
    });

    const startResWithDb = await lifecycleWithDb.start();
    assert.equal(startResWithDb.dbConnected, true);
    assert.equal(startResWithDb.workerStarted, true);
    assert.equal(workerConnected.isRunning(), true);
    // Calling start() a second time does not create a second timer
    assert.equal(workerConnected.start(), false);

    await lifecycleWithDb.shutdown();
    assert.equal(workerConnected.isRunning(), false);
    assert.deepEqual(callOrder, [
      "connect_db",
      "start_http",
      "close_http",
      "worker_stop",
      "disconnect_db",
    ]);
  });
});
