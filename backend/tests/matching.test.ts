import assert from "node:assert/strict";
import http from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import express from "express";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import type {
  CognitoTokenVerifier,
  VerifiedCognitoIdentity,
} from "../src/modules/auth/auth.types.js";
import type {
  CreateListingPersistenceData,
  ListingRepository,
  UpdateListingPersistenceData,
} from "../src/modules/listings/listing.service.js";
import type {
  FoodListing,
  ListingStatus,
} from "../src/modules/listings/listing.types.js";
import { FoodOfferModel } from "../src/modules/matching/matching.model.js";
import {
  evaluateCandidateNgo,
  createMatchingService,
  type CreateCandidateOffersOptions,
  type CreateOfferPersistenceItem,
  type MatchingRepository,
} from "../src/modules/matching/matching.service.js";
import {
  MATCHING_CONFIG,
  type DonorOfferView,
  type FoodOffer,
  type NgoOfferView,
  type OfferStatus,
} from "../src/modules/matching/matching.types.js";
import { stripInternalReviewFields, type NgoRepository } from "../src/modules/ngos/ngo.service.js";
import type {
  AdminNgoReviewProfile,
  NgoAcceptedFoodType,
  PublicNgoProfile,
} from "../src/modules/ngos/ngo.types.js";
import type { UserRepository } from "../src/modules/users/user.service.js";
import type { UpdateMyProfileInput, UserProfile } from "../src/modules/users/user.types.js";
import { ApiError } from "../src/utils/apiError.js";

function haversineKm(
  [lng1, lat1]: [number, number],
  [lng2, lat2]: [number, number]
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function createMemoryUserRepo(): UserRepository & {
  seed(u: UserProfile): void;
  clear(): void;
} {
  const map = new Map<string, UserProfile>();
  return {
    seed(u) {
      map.set(u.cognitoSub, { ...u });
    },
    clear() {
      map.clear();
    },
    async upsertFromCognitoIdentity(id) {
      const found = map.get(id.cognitoSub);
      if (found) return { ...found };
      throw new ApiError(404, "Missing user", "USER_NOT_FOUND");
    },
    async findByCognitoSub(sub) {
      const found = map.get(sub);
      return found ? { ...found } : null;
    },
    async updateProfileBySub(sub: string, updates: UpdateMyProfileInput) {
      const found = map.get(sub);
      if (!found) return null;
      const updated = { ...found, ...updates, updatedAt: new Date() };
      map.set(sub, updated);
      return { ...updated };
    },
  };
}

function createMemoryListingRepo(): ListingRepository & {
  seed(l: FoodListing): void;
  getRaw(id: string): FoodListing | null;
  clear(): void;
} {
  const map = new Map<string, FoodListing>();
  return {
    seed(l) {
      map.set(l.id, { ...l });
    },
    getRaw(id) {
      const found = map.get(id);
      return found ? { ...found } : null;
    },
    clear() {
      map.clear();
    },
    async create(data: CreateListingPersistenceData) {
      const now = new Date();
      const created: FoodListing = {
        id: new mongoose.Types.ObjectId().toString(),
        ...data,
        status: "available",
        createdAt: now,
        updatedAt: now,
      };
      map.set(created.id, created);
      return { ...created };
    },
    async findManyByDonor({ donorId, status, page, limit }) {
      const items = Array.from(map.values()).filter(
        (l) => l.donorId === donorId && (!status || l.status === status)
      );
      const start = (page - 1) * limit;
      return { items: items.slice(start, start + limit), total: items.length };
    },
    async findByIdAndDonor({ listingId, donorId }) {
      const found = map.get(listingId);
      if (!found || found.donorId !== donorId) return null;
      return { ...found };
    },
    async updateByIdAndDonor({
      listingId,
      donorId,
      updates,
    }: {
      listingId: string;
      donorId: string;
      updates: UpdateListingPersistenceData;
    }) {
      const found = map.get(listingId);
      if (!found || found.donorId !== donorId) return null;
      const updated = { ...found, ...updates, updatedAt: new Date() };
      map.set(listingId, updated);
      return { ...updated };
    },
    async cancelByIdAndDonor({ listingId, donorId }) {
      const found = map.get(listingId);
      if (!found || found.donorId !== donorId) return null;
      const updated = { ...found, status: "cancelled" as ListingStatus, updatedAt: new Date() };
      map.set(listingId, updated);
      return { ...updated };
    },
  };
}

function createMemoryNgoRepo(): NgoRepository & {
  seed(n: AdminNgoReviewProfile): void;
  all(): AdminNgoReviewProfile[];
  clear(): void;
} {
  const map = new Map<string, AdminNgoReviewProfile>();
  return {
    seed(n) {
      map.set(n.id, { ...n });
    },
    all() {
      return Array.from(map.values()).map((n) => ({ ...n }));
    },
    clear() {
      map.clear();
    },
    async createWithUserSync() {
      throw new Error("Not used in matching tests");
    },
    async findByUserId(userId) {
      for (const n of map.values()) {
        if (n.userId === userId) return { ...n };
      }
      return null;
    },
    async findById(id) {
      const found = map.get(id);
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
    async findVerifiedById(id) {
      const found = map.get(id);
      if (!found || found.verificationStatus !== "verified") return null;
      return stripInternalReviewFields(found);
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

function createMemoryMatchingRepo(
  listingRepo: ReturnType<typeof createMemoryListingRepo>,
  ngoRepo: ReturnType<typeof createMemoryNgoRepo>
): MatchingRepository & {
  seedOffer(offer: FoodOffer): void;
  allOffers(): FoodOffer[];
  clear(): void;
} {
  const offers = new Map<string, FoodOffer>();

  return {
    seedOffer(offer) {
      offers.set(offer.id, { ...offer });
    },
    allOffers() {
      return Array.from(offers.values()).map((o) => ({ ...o }));
    },
    clear() {
      offers.clear();
    },
    async findEligibleNgoCandidatesNearPoint({
      coordinates,
      radiusKm,
      foodType,
      minMealCapacity,
    }) {
      return ngoRepo
        .all()
        .filter(
          (ngo) =>
            ngo.verificationStatus === "verified" &&
            ngo.isCurrentlyAccepting &&
            ngo.acceptedFoodTypes.includes(foodType) &&
            ngo.maxMealCapacity >= minMealCapacity
        )
        .map((ngo) => ({
          ngo: stripInternalReviewFields(ngo),
          distanceKm: haversineKm(coordinates, ngo.location.coordinates),
        }))
        .filter((entry) => entry.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm);
    },
    async findListingById(listingId) {
      return listingRepo.getRaw(listingId);
    },
    async findOffersByListingId(listingId): Promise<DonorOfferView[]> {
      return Array.from(offers.values())
        .filter((o) => o.listingId === listingId)
        .sort((a, b) => a.rank - b.rank)
        .map((o) => {
          const ngoRaw = ngoRepo.all().find((n) => n.id === o.ngoId);
          return {
            ...o,
            ngo: ngoRaw
              ? {
                  id: ngoRaw.id,
                  organizationName: ngoRaw.organizationName,
                  city: ngoRaw.city,
                  district: ngoRaw.district,
                  state: ngoRaw.state,
                  acceptedFoodTypes: ngoRaw.acceptedFoodTypes,
                  maxMealCapacity: ngoRaw.maxMealCapacity,
                  isCurrentlyAccepting: ngoRaw.isCurrentlyAccepting,
                  verificationStatus: ngoRaw.verificationStatus,
                }
              : null,
          };
        });
    },
    async findOffersByNgoId({ ngoId, status, page, limit }) {
      const safeStatus: Exclude<OfferStatus, "queued"> =
        status && (status as string) !== "queued" ? status : "pending";

      const filtered = Array.from(offers.values())
        .filter((o) => o.ngoId === ngoId && o.status === safeStatus)
        .sort(
          (a, b) =>
            (b.offeredAt?.getTime() ?? 0) - (a.offeredAt?.getTime() ?? 0) ||
            a.rank - b.rank
        );

      const start = (page - 1) * limit;
      const items: NgoOfferView[] = filtered
        .slice(start, start + limit)
        .map((o) => {
          const l = listingRepo.getRaw(o.listingId);
          return {
            ...o,
            listing: l
              ? {
                  id: l.id,
                  foodName: l.foodName,
                  description: l.description,
                  category: l.category,
                  quantity: l.quantity,
                  quantityUnit: l.quantityUnit,
                  foodType: l.foodType,
                  preparedAt: l.preparedAt,
                  safeUntil: l.safeUntil,
                  pickupAddress: l.pickupAddress,
                  location: l.location,
                  status: l.status,
                }
              : null,
          };
        });

      return { items, total: filtered.length };
    },
    async createCandidateOffers(
      listingId: string,
      items: Omit<CreateOfferPersistenceItem, "rank">[],
      options: CreateCandidateOffersOptions
    ): Promise<FoodOffer[]> {
      const existing = Array.from(offers.values()).filter(
        (o) => o.listingId === listingId
      );
      const hasExistingPending = existing.some((o) => o.status === "pending");
      const activeOrQueuedNgoIds = new Set(
        existing
          .filter((o) => o.status === "pending" || o.status === "queued")
          .map((o) => o.ngoId)
      );
      let nextRank =
        existing.reduce((max, o) => Math.max(max, o.rank), 0) + 1;
      let shouldPromoteNext = !hasExistingPending;

      const created: FoodOffer[] = [];
      for (const item of items) {
        if (activeOrQueuedNgoIds.has(item.ngoId)) continue;
        const isFirstActive = shouldPromoteNext;
        if (shouldPromoteNext) {
          shouldPromoteNext = false;
        }
        const now = new Date();
        const offer: FoodOffer = {
          id: new mongoose.Types.ObjectId().toString(),
          listingId: item.listingId,
          ngoId: item.ngoId,
          donorId: item.donorId,
          rank: nextRank++,
          matchScore: item.matchScore,
          matchReasons: item.matchReasons,
          distanceKm: item.distanceKm,
          estimatedTravelMinutes: null,
          status: isFirstActive ? "pending" : "queued",
          offeredAt: isFirstActive ? options.now : null,
          respondedAt: null,
          expiresAt: isFirstActive ? options.pendingExpiresAt : null,
          createdAt: now,
          updatedAt: now,
        };
        offers.set(offer.id, offer);
        created.push({ ...offer });
      }
      return created;
    },
    async findOfferByIdAndNgoId({ offerId, ngoId }) {
      const found = offers.get(offerId);
      if (!found || found.ngoId !== ngoId) return null;
      return { ...found };
    },
    async markOfferExpiredIfPending({ offerId, ngoId, now }) {
      const found = offers.get(offerId);
      if (!found || found.ngoId !== ngoId || found.status !== "pending") {
        return null;
      }
      const updated: FoodOffer = {
        ...found,
        status: "expired",
        respondedAt: now,
        updatedAt: now,
      };
      offers.set(offerId, updated);
      return { ...updated };
    },
    async acceptOfferAndReserveListing({ offerId, ngoId, listingId, now }) {
      const listing = listingRepo.getRaw(listingId);
      if (
        !listing ||
        listing.status !== "available" ||
        listing.safeUntil.getTime() <= now.getTime()
      ) {
        throw new ApiError(
          409,
          "Food listing is no longer available for acceptance.",
          "LISTING_NOT_AVAILABLE"
        );
      }

      const targetOffer = offers.get(offerId);
      if (
        !targetOffer ||
        targetOffer.ngoId !== ngoId ||
        targetOffer.status !== "pending" ||
        !targetOffer.expiresAt ||
        targetOffer.expiresAt.getTime() <= now.getTime()
      ) {
        throw new ApiError(
          409,
          "Offer could not be accepted in its current state.",
          "OFFER_NOT_ACCEPTABLE"
        );
      }

      const reservedListing: FoodListing = {
        ...listing,
        status: "reserved",
        updatedAt: now,
      };
      listingRepo.seed(reservedListing);

      const acceptedOffer: FoodOffer = {
        ...targetOffer,
        status: "accepted",
        respondedAt: now,
        updatedAt: now,
      };
      offers.set(offerId, acceptedOffer);

      for (const [id, other] of offers.entries()) {
        if (
          other.listingId === listingId &&
          id !== offerId &&
          (other.status === "pending" || other.status === "queued")
        ) {
          offers.set(id, {
            ...other,
            status: "cancelled",
            respondedAt: now,
            updatedAt: now,
          });
        }
      }

      return { offer: { ...acceptedOffer }, listing: { ...reservedListing } };
    },
    async rejectOfferByNgo({ offerId, ngoId, now }) {
      const found = offers.get(offerId);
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
      offers.set(offerId, updated);
      return { ...updated };
    },
    async activateNextQueuedOfferForListing({ listingId, now, expiresAt }) {
      const listingOffers = Array.from(offers.values()).filter(
        (o) => o.listingId === listingId
      );
      if (listingOffers.some((o) => o.status === "pending")) {
        throw new ApiError(
          409,
          "An active pending offer already exists for this listing.",
          "ACTIVE_OFFER_ALREADY_EXISTS"
        );
      }
      const nextQueued = listingOffers
        .filter((o) => o.status === "queued")
        .sort((a, b) => a.rank - b.rank)[0];
      if (!nextQueued) return null;

      const activated: FoodOffer = {
        ...nextQueued,
        status: "pending",
        offeredAt: now,
        expiresAt,
        respondedAt: null,
        updatedAt: now,
      };
      offers.set(nextQueued.id, activated);
      return { ...activated };
    },
  };
}

function createMockVerifier(): CognitoTokenVerifier {
  const tokens: Record<string, VerifiedCognitoIdentity> = {
    "donor-1-token": {
      cognitoSub: "sub-donor-1",
      email: "donor1@private.org",
      fullName: "Donor One",
      username: "donor1",
      tokenUse: "access",
      scope: ["openid"],
    },
    "donor-2-token": {
      cognitoSub: "sub-donor-2",
      email: "donor2@private.org",
      fullName: "Donor Two",
      username: "donor2",
      tokenUse: "access",
      scope: ["openid"],
    },
    "ngo-1-token": {
      cognitoSub: "sub-ngo-1",
      email: "ngo1@org.org",
      fullName: "NGO One",
      username: "ngo1",
      tokenUse: "access",
      scope: ["openid"],
    },
    "ngo-2-token": {
      cognitoSub: "sub-ngo-2",
      email: "ngo2@org.org",
      fullName: "NGO Two",
      username: "ngo2",
      tokenUse: "access",
      scope: ["openid"],
    },
    "ngo-pending-token": {
      cognitoSub: "sub-ngo-pending",
      email: "pending@org.org",
      fullName: "Pending NGO",
      username: "pendingngo",
      tokenUse: "access",
      scope: ["openid"],
    },
  };
  return {
    async verifyAccessToken(token) {
      const found = tokens[token];
      if (!found) {
        throw new ApiError(401, "Invalid token", "AUTH_INVALID_TOKEN");
      }
      return found;
    },
  };
}

async function startServer(app: express.Express) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("Port bind failed");
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

function makeListing(overrides: Partial<FoodListing> = {}): FoodListing {
  const now = Date.now();
  return {
    id: new mongoose.Types.ObjectId().toString(),
    donorId: new mongoose.Types.ObjectId().toString(),
    foodName: "Saffron Vegetable Biryani",
    description: "Sealed stainless trays.",
    category: "rice",
    quantity: 100,
    quantityUnit: "plates",
    foodType: "vegetarian",
    preparedAt: new Date(now - 20 * 60_000),
    safeUntil: new Date(now + 180 * 60_000),
    pickupAddress: "Alkapuri Road, Vadodara",
    location: { type: "Point", coordinates: [73.1812, 22.3072] },
    images: [],
    status: "available",
    createdAt: new Date(now),
    updatedAt: new Date(now),
    ...overrides,
  };
}

function makeNgo(
  overrides: Partial<AdminNgoReviewProfile> = {}
): AdminNgoReviewProfile {
  const now = new Date();
  return {
    id: new mongoose.Types.ObjectId().toString(),
    userId: new mongoose.Types.ObjectId().toString(),
    organizationName: "Seva Ashram Trust",
    registrationNumber: "REG-001",
    description: null,
    contactPerson: "Meera",
    contactPhone: "+91 98250 11420",
    contactEmail: null,
    addressLine: "18 Palace Road",
    city: "Vadodara",
    district: "Raopura",
    state: "Gujarat",
    postalCode: "390001",
    location: { type: "Point", coordinates: [73.19, 22.308] },
    acceptedFoodTypes: ["vegetarian"],
    maxMealCapacity: 150,
    operatingHours: null,
    operatingDays: [],
    isCurrentlyAccepting: true,
    verificationStatus: "verified",
    verificationNotes: "Confidential admin note",
    verifiedAt: now,
    verifiedBy: new mongoose.Types.ObjectId().toString(),
    rejectedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("Matching Engine eligibility & deterministic scoring", () => {
  it("excludes pending, rejected, non-accepting, invalid-location, incompatible, unknown, insufficient-capacity, non-plate, out-of-radius, and short-window NGOs", () => {
    const nowMs = Date.now();
    const listing = makeListing({
      quantity: 100,
      quantityUnit: "plates",
      foodType: "vegan",
      safeUntil: new Date(nowMs + 180 * 60_000),
    });

    const baseNgo: PublicNgoProfile = stripInternalReviewFields(
      makeNgo({ acceptedFoodTypes: ["vegan"], maxMealCapacity: 200 })
    );

    assert.equal(
      evaluateCandidateNgo({
        listing,
        ngo: baseNgo,
        distanceKm: 2,
        radiusKm: 25,
        nowMs,
      }).eligible,
      true
    );

    assert.equal(
      evaluateCandidateNgo({
        listing,
        ngo: { ...baseNgo, verificationStatus: "pending" },
        distanceKm: 2,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );

    assert.equal(
      evaluateCandidateNgo({
        listing,
        ngo: { ...baseNgo, verificationStatus: "rejected" },
        distanceKm: 2,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );

    assert.equal(
      evaluateCandidateNgo({
        listing,
        ngo: { ...baseNgo, isCurrentlyAccepting: false },
        distanceKm: 2,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );

    assert.equal(
      evaluateCandidateNgo({
        listing,
        ngo: { ...baseNgo, location: { type: "Point", coordinates: [200, 22] } },
        distanceKm: 2,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );

    // Vegetarian NGO does NOT automatically match vegan food
    assert.equal(
      evaluateCandidateNgo({
        listing,
        ngo: { ...baseNgo, acceptedFoodTypes: ["vegetarian"] },
        distanceKm: 2,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );

    // Unknown food type excluded
    assert.equal(
      evaluateCandidateNgo({
        listing: { ...listing, foodType: "unknown" },
        ngo: baseNgo,
        distanceKm: 2,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );

    // Insufficient capacity excluded
    assert.equal(
      evaluateCandidateNgo({
        listing,
        ngo: { ...baseNgo, maxMealCapacity: 80 },
        distanceKm: 2,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );

    // Non-plate unit excluded
    assert.equal(
      evaluateCandidateNgo({
        listing: { ...listing, quantityUnit: "kg" },
        ngo: baseNgo,
        distanceKm: 2,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );

    // Outside radius excluded
    assert.equal(
      evaluateCandidateNgo({
        listing,
        ngo: baseNgo,
        distanceKm: 26,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );

    // Too short safe window excluded (10 km @ 20 km/h = 30 min + 20 min buffer = 50 min needed)
    assert.equal(
      evaluateCandidateNgo({
        listing: { ...listing, safeUntil: new Date(nowMs + 40 * 60_000) },
        ngo: baseNgo,
        distanceKm: 10,
        radiusKm: 25,
        nowMs,
      }).eligible,
      false
    );
  });

  it("computes bounded 0-100 score breakdown without fabricating travel minutes or favoring oversized capacity blindly", () => {
    const nowMs = Date.now();
    const listing = makeListing({
      quantity: 100,
      quantityUnit: "plates",
      foodType: "vegetarian",
      safeUntil: new Date(nowMs + 240 * 60_000),
    });

    const rightSized = stripInternalReviewFields(
      makeNgo({ maxMealCapacity: 120, acceptedFoodTypes: ["vegetarian"] })
    );
    const megaWarehouse = stripInternalReviewFields(
      makeNgo({ maxMealCapacity: 5000, acceptedFoodTypes: ["vegetarian"] })
    );

    const resRight = evaluateCandidateNgo({
      listing,
      ngo: rightSized,
      distanceKm: 3,
      radiusKm: 25,
      nowMs,
    });
    const resMega = evaluateCandidateNgo({
      listing,
      ngo: megaWarehouse,
      distanceKm: 3,
      radiusKm: 25,
      nowMs,
    });

    assert.equal(resRight.eligible, true);
    assert.equal(resRight.estimatedTravelMinutes, null);
    assert.ok((resRight.matchScore ?? 0) <= 100);
    assert.ok(
      (resRight.matchReasons?.breakdown.capacityScore ?? 0) >
        (resMega.matchReasons?.breakdown.capacityScore ?? 0)
    );
    assert.equal(
      resRight.matchReasons?.breakdown.availabilityScore,
      MATCHING_CONFIG.WEIGHTS.AVAILABILITY_MAX
    );
  });
});

describe("FoodOffer Mongoose model schema & indexes", () => {
  it("validates FoodOffer schema and defines partial unique active offer index", () => {
    const now = new Date();
    const doc = new FoodOfferModel({
      listingId: new mongoose.Types.ObjectId(),
      ngoId: new mongoose.Types.ObjectId(),
      donorId: new mongoose.Types.ObjectId(),
      rank: 1,
      matchScore: 88.5,
      matchReasons: {
        distanceKm: 2.1,
        foodCompatibility: "Verified match for vegetarian",
        capacityFit: "NGO capacity 200 meals >= 100 plates",
        remainingSafeMinutes: 160,
        heuristicNote: "Straight-line geographic distance used",
        breakdown: {
          proximityScore: 36.64,
          capacityScore: 24,
          safeWindowScore: 20,
          availabilityScore: 10,
        },
      },
      distanceKm: 2.1,
      estimatedTravelMinutes: null,
      offeredAt: now,
      expiresAt: new Date(now.getTime() + 5 * 60_000),
    });

    assert.equal(doc.validateSync(), undefined);
    assert.equal(doc.status, "queued");
    assert.equal(doc.estimatedTravelMinutes, null);

    const indexes = FoodOfferModel.schema.indexes();
    const hasPartialUnique = indexes.some(
      ([fields, opts]) =>
        fields.listingId === 1 &&
        fields.ngoId === 1 &&
        opts.unique === true &&
        opts.partialFilterExpression?.status === "pending"
    );
    const hasSinglePendingPerListing = indexes.some(
      ([fields, opts]) =>
        fields.listingId === 1 &&
        fields.ngoId === undefined &&
        opts.unique === true &&
        opts.partialFilterExpression?.status === "pending"
    );
    assert.equal(hasPartialUnique, true);
    assert.equal(hasSinglePendingPerListing, true);
  });
});

describe("Module 5 HTTP APIs: Matching & Offer Lifecycle", () => {
  const userRepo = createMemoryUserRepo();
  const listingRepo = createMemoryListingRepo();
  const ngoRepo = createMemoryNgoRepo();
  const matchingRepo = createMemoryMatchingRepo(listingRepo, ngoRepo);
  const verifier = createMockVerifier();

  let currentNow = new Date();
  const donor1Id = new mongoose.Types.ObjectId().toString();
  const donor2Id = new mongoose.Types.ObjectId().toString();
  const ngo1UserId = new mongoose.Types.ObjectId().toString();
  const ngo2UserId = new mongoose.Types.ObjectId().toString();
  const pendingNgoUserId = new mongoose.Types.ObjectId().toString();

  let ngo1Id = "";
  let ngo2Id = "";
  let baseUrl = "";
  let closeServer: () => Promise<void>;

  before(async () => {
    const app = createApp({
      authVerifier: verifier,
      userRepository: userRepo,
      listingRepository: listingRepo,
      ngoRepository: ngoRepo,
      matchingRepository: matchingRepo,
      checkDatabaseReady: () => true,
      nowProvider: () => currentNow,
    });
    const started = await startServer(app);
    baseUrl = started.baseUrl;
    closeServer = started.close;
  });

  after(async () => {
    await closeServer();
  });

  beforeEach(() => {
    currentNow = new Date();
    userRepo.clear();
    listingRepo.clear();
    ngoRepo.clear();
    matchingRepo.clear();

    userRepo.seed({
      id: donor1Id,
      cognitoSub: "sub-donor-1",
      email: "donor1@private.org",
      fullName: "Donor One",
      phoneNumber: "+91 90000 00001",
      role: "donor",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: currentNow,
      updatedAt: currentNow,
    });
    userRepo.seed({
      id: donor2Id,
      cognitoSub: "sub-donor-2",
      email: "donor2@private.org",
      fullName: "Donor Two",
      phoneNumber: null,
      role: "donor",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: currentNow,
      updatedAt: currentNow,
    });
    userRepo.seed({
      id: ngo1UserId,
      cognitoSub: "sub-ngo-1",
      email: "ngo1@org.org",
      fullName: "NGO One",
      phoneNumber: null,
      role: "ngo",
      accountStatus: "active",
      ngoVerificationStatus: "verified",
      createdAt: currentNow,
      updatedAt: currentNow,
    });
    userRepo.seed({
      id: ngo2UserId,
      cognitoSub: "sub-ngo-2",
      email: "ngo2@org.org",
      fullName: "NGO Two",
      phoneNumber: null,
      role: "ngo",
      accountStatus: "active",
      ngoVerificationStatus: "verified",
      createdAt: currentNow,
      updatedAt: currentNow,
    });
    userRepo.seed({
      id: pendingNgoUserId,
      cognitoSub: "sub-ngo-pending",
      email: "pending@org.org",
      fullName: "Pending NGO",
      phoneNumber: null,
      role: "ngo",
      accountStatus: "active",
      ngoVerificationStatus: "pending",
      createdAt: currentNow,
      updatedAt: currentNow,
    });

    ngo1Id = new mongoose.Types.ObjectId().toString();
    ngo2Id = new mongoose.Types.ObjectId().toString();

    ngoRepo.seed(
      makeNgo({
        id: ngo1Id,
        userId: ngo1UserId,
        organizationName: "Near Verified Kitchen",
        location: { type: "Point", coordinates: [73.185, 22.308] },
        acceptedFoodTypes: ["vegetarian", "vegan"],
        maxMealCapacity: 150,
        verificationStatus: "verified",
      })
    );
    ngoRepo.seed(
      makeNgo({
        id: ngo2Id,
        userId: ngo2UserId,
        organizationName: "Farther Verified Shelter",
        location: { type: "Point", coordinates: [73.25, 22.33] },
        acceptedFoodTypes: ["vegetarian"],
        maxMealCapacity: 250,
        verificationStatus: "verified",
      })
    );
    ngoRepo.seed(
      makeNgo({
        userId: pendingNgoUserId,
        organizationName: "Unverified Shelter",
        location: { type: "Point", coordinates: [73.1815, 22.3073] },
        acceptedFoodTypes: ["vegetarian", "vegan"],
        maxMealCapacity: 300,
        verificationStatus: "pending",
      })
    );
  });

  it("sets rank #1 to pending and remaining candidates to queued, enforces one pending offer per listing, prevents duplicates, and preserves historical offers", async () => {
    const listing = makeListing({
      donorId: donor1Id,
      quantity: 100,
      quantityUnit: "plates",
      foodType: "vegetarian",
      safeUntil: new Date(currentNow.getTime() + 180 * 60_000),
    });
    listingRepo.seed(listing);

    // Seed a historical rejected offer for NGO 1 to ensure history is preserved
    const histOfferId = new mongoose.Types.ObjectId().toString();
    matchingRepo.seedOffer({
      id: histOfferId,
      listingId: listing.id,
      ngoId: ngo1Id,
      donorId: donor1Id,
      rank: 1,
      matchScore: 70,
      matchReasons: {
        distanceKm: 1,
        foodCompatibility: "Verified",
        capacityFit: "Ok",
        remainingSafeMinutes: 180,
        heuristicNote: "Straight-line",
        breakdown: {
          proximityScore: 30,
          capacityScore: 20,
          safeWindowScore: 10,
          availabilityScore: 10,
        },
      },
      distanceKm: 1,
      estimatedTravelMinutes: null,
      status: "rejected",
      offeredAt: new Date(currentNow.getTime() - 60_000),
      respondedAt: new Date(currentNow.getTime() - 30_000),
      expiresAt: new Date(currentNow.getTime() + 240_000),
      createdAt: currentNow,
      updatedAt: currentNow,
    });

    const matchRes = await fetch(`${baseUrl}/api/v1/listings/${listing.id}/match`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ radiusKm: 25 }),
    });
    assert.equal(matchRes.status, 200);
    const matchBody = (await matchRes.json()) as {
      matchedCount: number;
      offers: FoodOffer[];
    };

    assert.equal(matchBody.matchedCount, 2);
    assert.equal(matchBody.offers[0].ngoId, ngo1Id);
    assert.equal(matchBody.offers[0].rank, 2);
    assert.equal(matchBody.offers[0].status, "pending");
    assert.ok(matchBody.offers[0].offeredAt !== null);
    assert.ok(matchBody.offers[0].expiresAt !== null);

    assert.equal(matchBody.offers[1].ngoId, ngo2Id);
    assert.equal(matchBody.offers[1].rank, 3);
    assert.equal(matchBody.offers[1].status, "queued");
    assert.equal(matchBody.offers[1].offeredAt, null);
    assert.equal(matchBody.offers[1].expiresAt, null);
    assert.equal(matchBody.offers[0].estimatedTravelMinutes, null);
    assert.equal(listingRepo.getRaw(listing.id)?.status, "available");

    const pendingCount = matchingRepo
      .allOffers()
      .filter((o) => o.listingId === listing.id && o.status === "pending").length;
    assert.equal(pendingCount, 1);

    // Re-running match does not create duplicate active or queued offers
    const dupMatchRes = await fetch(
      `${baseUrl}/api/v1/listings/${listing.id}/match`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    assert.equal(dupMatchRes.status, 200);
    const dupMatchBody = (await dupMatchRes.json()) as { matchedCount: number };
    assert.equal(dupMatchBody.matchedCount, 0);

    // Donor sees ALL offers (historical rejected + pending + queued) with ranks & scores, without NGO internal notes
    const donorOffersRes = await fetch(
      `${baseUrl}/api/v1/listings/${listing.id}/offers`,
      { headers: { Authorization: "Bearer donor-1-token" } }
    );
    assert.equal(donorOffersRes.status, 200);
    const donorOffersBody = (await donorOffersRes.json()) as {
      offers: DonorOfferView[];
    };
    assert.equal(donorOffersBody.offers.length, 3);
    assert.equal(donorOffersBody.offers[1].status, "pending");
    assert.equal(donorOffersBody.offers[2].status, "queued");
    assert.equal(
      "verificationNotes" in (donorOffersBody.offers[0].ngo ?? {}),
      false
    );

    // NGO 2 (queued) CANNOT see queued offers via GET /api/v1/ngos/offers
    const ngo2OffersRes = await fetch(`${baseUrl}/api/v1/ngos/offers`, {
      headers: { Authorization: "Bearer ngo-2-token" },
    });
    assert.equal(ngo2OffersRes.status, 200);
    const ngo2OffersBody = (await ngo2OffersRes.json()) as {
      offers: NgoOfferView[];
    };
    assert.equal(ngo2OffersBody.offers.length, 0);

    // Explicitly querying ?status=queued is rejected
    const queuedQueryRes = await fetch(
      `${baseUrl}/api/v1/ngos/offers?status=queued`,
      { headers: { Authorization: "Bearer ngo-2-token" } }
    );
    assert.equal(queuedQueryRes.status, 400);

    // Expiration cap <= listing.safeUntil
    const tightListing = makeListing({
      donorId: donor1Id,
      quantity: 50,
      quantityUnit: "plates",
      foodType: "vegetarian",
      location: { type: "Point", coordinates: [73.185, 22.308] },
      safeUntil: new Date(currentNow.getTime() + 23 * 60_000),
    });
    listingRepo.seed(tightListing);
    const tightRes = await fetch(
      `${baseUrl}/api/v1/listings/${tightListing.id}/match`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    const tightBody = (await tightRes.json()) as { offers: FoodOffer[] };
    assert.ok(tightBody.offers.length >= 1);
    assert.equal(tightBody.offers[0].status, "pending");
    assert.ok(
      new Date(tightBody.offers[0].expiresAt!).getTime() <=
        tightListing.safeUntil.getTime()
    );
  });

  it("handles no-candidates, non-plate unit, unknown foodType, and expired/non-available listing errors", async () => {
    const kgListing = makeListing({
      donorId: donor1Id,
      quantity: 25,
      quantityUnit: "kg",
      foodType: "vegetarian",
    });
    listingRepo.seed(kgListing);

    const kgRes = await fetch(
      `${baseUrl}/api/v1/listings/${kgListing.id}/match`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    assert.equal(kgRes.status, 200);
    assert.equal(((await kgRes.json()) as { matchedCount: number }).matchedCount, 0);

    const expiredListing = makeListing({
      donorId: donor1Id,
      safeUntil: new Date(currentNow.getTime() - 60_000),
    });
    listingRepo.seed(expiredListing);
    const expRes = await fetch(
      `${baseUrl}/api/v1/listings/${expiredListing.id}/match`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    assert.equal(expRes.status, 400);

    const reservedListing = makeListing({
      donorId: donor1Id,
      status: "reserved",
    });
    listingRepo.seed(reservedListing);
    const resvRes = await fetch(
      `${baseUrl}/api/v1/listings/${reservedListing.id}/match`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    assert.equal(resvRes.status, 409);
  });

  it("enforces role authorization, cross-donor/cross-NGO isolation, unverified NGO denial, and protected field rejection", async () => {
    const listing = makeListing({ donorId: donor1Id });
    listingRepo.seed(listing);

    // Unauthenticated
    assert.equal(
      (await fetch(`${baseUrl}/api/v1/listings/${listing.id}/match`, { method: "POST" })).status,
      401
    );

    // Donor 2 cannot match or view Donor 1's listing offers
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/listings/${listing.id}/match`, {
          method: "POST",
          headers: { Authorization: "Bearer donor-2-token" },
        })
      ).status,
      404
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/listings/${listing.id}/offers`, {
          headers: { Authorization: "Bearer donor-2-token" },
        })
      ).status,
      404
    );

    // Non-NGO cannot access NGO offers
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/ngos/offers`, {
          headers: { Authorization: "Bearer donor-1-token" },
        })
      ).status,
      403
    );

    // Unverified NGO cannot view or accept offers
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/ngos/offers`, {
          headers: { Authorization: "Bearer ngo-pending-token" },
        })
      ).status,
      403
    );

    // Client-supplied protected fields rejected on /match
    const badMatchBody = await fetch(
      `${baseUrl}/api/v1/listings/${listing.id}/match`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer donor-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ donorId: donor2Id, matchScore: 99 }),
      }
    );
    assert.equal(badMatchBody.status, 400);
  });

  it("handles NGO offer acceptance (atomic reservation + cancelling queued offers), rejection, expiration, and Module 6 next-queued activation", async () => {
    const listing = makeListing({
      donorId: donor1Id,
      quantity: 100,
      quantityUnit: "plates",
      foodType: "vegetarian",
    });
    listingRepo.seed(listing);

    const matchRes = await fetch(`${baseUrl}/api/v1/listings/${listing.id}/match`, {
      method: "POST",
      headers: { Authorization: "Bearer donor-1-token" },
    });
    const { offers } = (await matchRes.json()) as { offers: FoodOffer[] };
    const offerNgo1 = offers.find((o) => o.ngoId === ngo1Id)!;
    const offerNgo2 = offers.find((o) => o.ngoId === ngo2Id)!;

    assert.equal(offerNgo1.status, "pending");
    assert.equal(offerNgo2.status, "queued");

    // NGO 1 views its pending offer (without donor private email/phone)
    const ngo1OffersRes = await fetch(`${baseUrl}/api/v1/ngos/offers`, {
      headers: { Authorization: "Bearer ngo-1-token" },
    });
    assert.equal(ngo1OffersRes.status, 200);
    const ngo1OffersBody = (await ngo1OffersRes.json()) as {
      offers: NgoOfferView[];
    };
    assert.equal(ngo1OffersBody.offers.length, 1);
    assert.equal(ngo1OffersBody.offers[0].id, offerNgo1.id);
    assert.equal("donorEmail" in (ngo1OffersBody.offers[0].listing ?? {}), false);

    // NGO 2 cannot accept or reject NGO 1's offer, and cannot accept its own queued offer before activation
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/ngos/offers/${offerNgo1.id}/accept`, {
          method: "POST",
          headers: { Authorization: "Bearer ngo-2-token" },
        })
      ).status,
      404
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/ngos/offers/${offerNgo2.id}/accept`, {
          method: "POST",
          headers: { Authorization: "Bearer ngo-2-token" },
        })
      ).status,
      409
    );

    // Concurrent acceptance race on NGO 1's pending offer: only one succeeds, sibling queued offer is cancelled
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/api/v1/ngos/offers/${offerNgo1.id}/accept`, {
        method: "POST",
        headers: { Authorization: "Bearer ngo-1-token" },
      }),
      fetch(`${baseUrl}/api/v1/ngos/offers/${offerNgo1.id}/accept`, {
        method: "POST",
        headers: { Authorization: "Bearer ngo-1-token" },
      }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);
    assert.equal(listingRepo.getRaw(listing.id)?.status, "reserved");

    const allListingOffers = matchingRepo
      .allOffers()
      .filter((o) => o.listingId === listing.id);
    assert.equal(
      allListingOffers.find((o) => o.id === offerNgo1.id)?.status,
      "accepted"
    );
    assert.equal(
      allListingOffers.find((o) => o.id === offerNgo2.id)?.status,
      "cancelled"
    );

    // Second listing: Rejecting rank #1 leaves listing available and rank #2 queued; Module 6 helper activates rank #2
    const listing2 = makeListing({
      donorId: donor1Id,
      quantity: 80,
      quantityUnit: "plates",
      foodType: "vegetarian",
    });
    listingRepo.seed(listing2);
    const match2Res = await fetch(
      `${baseUrl}/api/v1/listings/${listing2.id}/match`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    const { offers: offers2 } = (await match2Res.json()) as {
      offers: FoodOffer[];
    };
    const offer2Ngo1 = offers2.find((o) => o.ngoId === ngo1Id)!;
    const offer2Ngo2 = offers2.find((o) => o.ngoId === ngo2Id)!;

    const svc = createMatchingService({
      listingRepository: listingRepo,
      ngoRepository: ngoRepo,
      matchingRepository: matchingRepo,
      checkDatabaseReady: () => true,
      nowProvider: () => currentNow,
    });

    // Cannot activate next queued offer while rank #1 is still pending
    await assert.rejects(
      () => svc.activateNextQueuedOffer({ listingId: listing2.id }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.statusCode === 409 &&
        err.code === "ACTIVE_OFFER_ALREADY_EXISTS"
    );

    // NGO 1 rejects rank #1 -> listing remains available, rank #2 remains queued
    const rejectRes = await fetch(
      `${baseUrl}/api/v1/ngos/offers/${offer2Ngo1.id}/reject`,
      {
        method: "POST",
        headers: { Authorization: "Bearer ngo-1-token" },
      }
    );
    assert.equal(rejectRes.status, 200);
    assert.equal(
      ((await rejectRes.json()) as { offer: { status: OfferStatus } }).offer.status,
      "rejected"
    );
    assert.equal(listingRepo.getRaw(listing2.id)?.status, "available");

    // Module 6 handoff activates rank #2 queued offer as pending with fresh deadline <= safeUntil
    const activationRes = await svc.activateNextQueuedOffer({
      listingId: listing2.id,
    });
    assert.equal(activationRes.activated, true);
    assert.equal(activationRes.offer?.id, offer2Ngo2.id);
    assert.equal(activationRes.offer?.status, "pending");
    assert.ok(activationRes.offer?.offeredAt !== null);
    assert.ok(
      activationRes.offer!.expiresAt!.getTime() <= listing2.safeUntil.getTime()
    );

    // NGO 2 can now see its activated pending offer
    const ngo2PendingRes = await fetch(`${baseUrl}/api/v1/ngos/offers`, {
      headers: { Authorization: "Bearer ngo-2-token" },
    });
    assert.equal(ngo2PendingRes.status, 200);
    assert.equal(
      ((await ngo2PendingRes.json()) as { offers: NgoOfferView[] }).offers.length,
      1
    );

    // Advance server clock past offer expiration -> NGO 2 cannot accept or reject expired offer
    currentNow = new Date(currentNow.getTime() + 10 * 60_000);
    const expiredAcceptRes = await fetch(
      `${baseUrl}/api/v1/ngos/offers/${offer2Ngo2.id}/accept`,
      {
        method: "POST",
        headers: { Authorization: "Bearer ngo-2-token" },
      }
    );
    assert.equal(expiredAcceptRes.status, 409);

    const expiredRejectRes = await fetch(
      `${baseUrl}/api/v1/ngos/offers/${offer2Ngo2.id}/reject`,
      {
        method: "POST",
        headers: { Authorization: "Bearer ngo-2-token" },
      }
    );
    assert.equal(expiredRejectRes.status, 409);

    // No queued offers left -> activateNextQueuedOffer returns activated: false
    const emptyActivation = await svc.activateNextQueuedOffer({
      listingId: listing2.id,
    });
    assert.equal(emptyActivation.activated, false);
    assert.equal(emptyActivation.offer, null);

    // Expired listing cannot activate queued offers
    const expiredListingWithQueue = makeListing({
      donorId: donor1Id,
      safeUntil: new Date(currentNow.getTime() - 60_000),
    });
    listingRepo.seed(expiredListingWithQueue);
    matchingRepo.seedOffer({
      ...offer2Ngo2,
      id: new mongoose.Types.ObjectId().toString(),
      listingId: expiredListingWithQueue.id,
      status: "queued",
      offeredAt: null,
      expiresAt: null,
    });

    await assert.rejects(
      () => svc.activateNextQueuedOffer({ listingId: expiredListingWithQueue.id }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.statusCode === 409 &&
        err.code === "LISTING_EXPIRED"
    );
  });
});
