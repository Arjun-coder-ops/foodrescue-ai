import assert from "node:assert/strict";
import http from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import type {
  CognitoTokenVerifier,
  VerifiedCognitoIdentity,
} from "../src/modules/auth/auth.types.js";
import type { ListingRepository } from "../src/modules/listings/listing.service.js";
import type { FoodListing } from "../src/modules/listings/listing.types.js";
import type { MatchingRepository } from "../src/modules/matching/matching.service.js";
import type { FoodOffer } from "../src/modules/matching/matching.types.js";
import {
  stripInternalReviewFields,
  type NgoRepository,
} from "../src/modules/ngos/ngo.service.js";
import type { AdminNgoReviewProfile } from "../src/modules/ngos/ngo.types.js";
import { createOtpSecurityService } from "../src/modules/pickups/otp.service.js";
import type { PickupRepository } from "../src/modules/pickups/pickup.service.js";
import type {
  InternalFoodRescue,
  PublicFoodRescue,
} from "../src/modules/pickups/pickup.types.js";
import type { UserRepository } from "../src/modules/users/user.service.js";
import type { UserProfile } from "../src/modules/users/user.types.js";
import { ApiError } from "../src/utils/apiError.js";

const TEST_OTP_SECRET = "phase6-otp-hmac-secret-at-least-32-chars";

function oid(): string {
  return new mongoose.Types.ObjectId().toHexString();
}

function createMemoryUserRepo(): UserRepository & {
  seed(u: UserProfile): void;
  getById(id: string): UserProfile | null;
  clear(): void;
} {
  const bySub = new Map<string, UserProfile>();
  const byId = new Map<string, UserProfile>();
  return {
    seed(u) {
      const copy = { ...u };
      bySub.set(u.cognitoSub, copy);
      byId.set(u.id, copy);
    },
    getById(id) {
      const found = byId.get(id);
      return found ? { ...found } : null;
    },
    clear() {
      bySub.clear();
      byId.clear();
    },
    async upsertFromCognitoIdentity() {
      throw new Error("Unused");
    },
    async findByCognitoSub(sub) {
      const found = bySub.get(sub);
      return found ? { ...found } : null;
    },
    async updateProfileBySub() {
      return null;
    },
  };
}

function createMemoryNgoRepo(): NgoRepository & {
  seed(n: AdminNgoReviewProfile): void;
  clear(): void;
} {
  const map = new Map<string, AdminNgoReviewProfile>();
  return {
    seed(n) {
      map.set(n.id, { ...n });
    },
    clear() {
      map.clear();
    },
    async createWithUserSync() {
      throw new Error("Unused");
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

function createMemoryListingRepo(): ListingRepository & {
  seed(l: FoodListing): void;
  getById(id: string): FoodListing | null;
  clear(): void;
} {
  const map = new Map<string, FoodListing>();
  return {
    seed(l) {
      map.set(l.id, { ...l });
    },
    getById(id) {
      const found = map.get(id);
      return found ? { ...found } : null;
    },
    clear() {
      map.clear();
    },
    async create() {
      throw new Error("Unused");
    },
    async findManyByDonor() {
      return { items: [], total: 0 };
    },
    async findByIdAndDonor({ listingId, donorId }) {
      const found = map.get(listingId);
      return found && found.donorId === donorId ? { ...found } : null;
    },
    async updateByIdAndDonor() {
      return null;
    },
    async cancelByIdAndDonor() {
      return null;
    },
  };
}

function createMemoryMatchingRepo(
  listingRepo: ReturnType<typeof createMemoryListingRepo>
): MatchingRepository & {
  seedOffer(o: FoodOffer): void;
  clear(): void;
} {
  const offers = new Map<string, FoodOffer>();
  return {
    seedOffer(o) {
      offers.set(o.id, { ...o });
    },
    clear() {
      offers.clear();
    },
    async findEligibleNgoCandidatesNearPoint() {
      return [];
    },
    async findListingById(listingId) {
      return listingRepo.getById(listingId);
    },
    async findOffersByListingId() {
      return [];
    },
    async findOffersByNgoId() {
      return { items: [], total: 0 };
    },
    async createCandidateOffers() {
      return [];
    },
    async findOfferByIdAndNgoId({ offerId, ngoId }) {
      const found = offers.get(offerId);
      return found && found.ngoId === ngoId ? { ...found } : null;
    },
    async markOfferExpiredIfPending() {
      return null;
    },
    async acceptOfferAndReserveListing() {
      throw new Error("Unused");
    },
    async rejectOfferByNgo() {
      return null;
    },
    async expirePendingOffers() {
      return 0;
    },
    async expireOffersForListing() {
      return 0;
    },
    async activateNextQueuedOfferForListing() {
      return null;
    },
  };
}

function createMemoryPickupRepo(
  userRepo: ReturnType<typeof createMemoryUserRepo>,
  listingRepo: ReturnType<typeof createMemoryListingRepo>
): PickupRepository & {
  seedRescue(r: InternalFoodRescue): void;
  clear(): void;
} {
  const rescues = new Map<string, InternalFoodRescue>();
  const toPublic = (r: InternalFoodRescue): PublicFoodRescue => ({
    id: r.id,
    listingId: r.listingId,
    offerId: r.offerId,
    donorId: r.donorId,
    ngoId: r.ngoId,
    ngoUserId: r.ngoUserId,
    volunteerId: r.volunteerId,
    assignedBy: r.assignedBy,
    assignedAt: r.assignedAt,
    status: r.status,
    pickupOtpStatus: {
      generated: Boolean(r.pickupOtp.hash),
      expiresAt: r.pickupOtp.expiresAt,
      verifiedAt: r.pickupOtp.verifiedAt,
      attempts: r.pickupOtp.attempts,
      maxAttempts: 5,
    },
    deliveryOtpStatus: {
      generated: Boolean(r.deliveryOtp.hash),
      expiresAt: r.deliveryOtp.expiresAt,
      verifiedAt: r.deliveryOtp.verifiedAt,
      attempts: r.deliveryOtp.attempts,
      maxAttempts: 5,
    },
    pickupProof: r.pickupProof,
    deliveryProof: r.deliveryProof,
    cancelledAt: r.cancelledAt,
    cancelledBy: r.cancelledBy,
    cancellationReason: r.cancellationReason,
    auditTrail: r.auditTrail,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  });

  return {
    seedRescue(r) {
      rescues.set(r.id, {
        ...r,
        pickupOtp: { ...r.pickupOtp },
        deliveryOtp: { ...r.deliveryOtp },
      });
    },
    clear() {
      rescues.clear();
    },
    async findOfferById() {
      return null;
    },
    async findListingById(listingId) {
      return listingRepo.getById(listingId);
    },
    async findUserById(userId) {
      return userRepo.getById(userId);
    },
    async findRescueById(rescueId) {
      const found = rescues.get(rescueId);
      return found
        ? {
            ...found,
            pickupOtp: { ...found.pickupOtp },
            deliveryOtp: { ...found.deliveryOtp },
          }
        : null;
    },
    async findActiveOrDeliveredRescueByOfferId() {
      return null;
    },
    async createRescue() {
      throw new Error("Unused");
    },
    async findManyForActor() {
      return { items: [], total: 0 };
    },
    async reassignVolunteer() {
      return null;
    },
    async recordOtpFailure({ rescueId, purpose, now }) {
      const r = rescues.get(rescueId);
      if (!r) return null;
      const otpObj = purpose === "pickup" ? r.pickupOtp : r.deliveryOtp;
      otpObj.attempts += 1;
      otpObj.lastAttemptAt = now;
      return r;
    },
    async regenerateOtp({ rescueId, purpose, newOtpState, now }) {
      const r = rescues.get(rescueId);
      if (!r) return null;
      if (purpose === "pickup") {
        r.pickupOtp = { ...newOtpState };
      } else {
        r.deliveryOtp = { ...newOtpState };
      }
      r.updatedAt = now;
      return r;
    },
    async completePickupVerification() {
      return null;
    },
    async completeDeliveryVerification({ rescueId, listingId, now }) {
      const r = rescues.get(rescueId);
      if (!r) throw new Error("Rescue missing");
      r.status = "delivered";
      r.deliveryOtp.verifiedAt = now;
      r.deliveryOtp.encrypted = null;
      r.updatedAt = now;
      const listing = listingRepo.getById(listingId)!;
      listing.status = "collected";
      listing.updatedAt = now;
      listingRepo.seed(listing);
      return { rescue: toPublic(r), listing };
    },
    async attachProofImage() {
      return null;
    },
    async cancelRescueAndListing() {
      throw new Error("Unused");
    },
    async markPickupOtpRegenerated() {
      throw new Error("Unused");
    },
    async findPublicRescueById(id) {
      const found = rescues.get(id);
      return found ? toPublic(found) : null;
    },
  };
}

describe("Phase 6 Final Corrections — Offer Detail & Delivery OTP Authorization", () => {
  const userRepo = createMemoryUserRepo();
  const ngoRepo = createMemoryNgoRepo();
  const listingRepo = createMemoryListingRepo();
  const matchingRepo = createMemoryMatchingRepo(listingRepo);
  const pickupRepo = createMemoryPickupRepo(userRepo, listingRepo);
  const otpService = createOtpSecurityService({
    hmacSecret: TEST_OTP_SECRET,
    expiryMinutes: 10,
    maxAttempts: 5,
    regenerationCooldownSeconds: 0,
    isConfigured: true,
  });

  const tokenIdentities = new Map<string, VerifiedCognitoIdentity>();
  const verifier: CognitoTokenVerifier = {
    async verifyAccessToken(token) {
      const id = tokenIdentities.get(token);
      if (!id) throw new ApiError(401, "Invalid token", "INVALID_TOKEN");
      return id;
    },
  };

  let now = new Date("2026-12-20T12:00:00.000Z");
  let server: http.Server;
  let baseUrl = "";

  const donorId = oid();
  const ngo1UserId = oid();
  const ngo1Id = oid();
  const ngo2UserId = oid();
  const ngo2Id = oid();
  const pendingNgoUserId = oid();
  const pendingNgoId = oid();
  const unregisteredNgoUserId = oid();
  const volunteerId = oid();
  const adminId = oid();

  const listingId = oid();
  const pendingOfferNgo1Id = oid();
  const queuedOfferNgo1Id = oid();
  const otherNgoOfferId = oid();
  const rescueId = oid();

  before(async () => {
    const app = createApp({
      authVerifier: verifier,
      userRepository: userRepo,
      ngoRepository: ngoRepo,
      listingRepository: listingRepo,
      matchingRepository: matchingRepo,
      pickupRepository: pickupRepo,
      otpService,
      checkDatabaseReady: () => true,
      nowProvider: () => now,
      isProductionProvider: () => false,
    });
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === "string") {
      throw new Error("Expected numeric server port");
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    now = new Date("2026-12-20T12:00:00.000Z");
    userRepo.clear();
    ngoRepo.clear();
    listingRepo.clear();
    matchingRepo.clear();
    pickupRepo.clear();
    tokenIdentities.clear();

    const makeUser = (
      id: string,
      token: string,
      role: UserProfile["role"],
      ngoVerificationStatus: UserProfile["ngoVerificationStatus"] = "not_applicable"
    ) => {
      const sub = `sub-${token}`;
      tokenIdentities.set(token, {
        cognitoSub: sub,
        email: `${token}@example.org`,
        fullName: token,
        username: sub,
        tokenUse: "access",
        scope: [],
      });
      userRepo.seed({
        id,
        cognitoSub: sub,
        email: `${token}@example.org`,
        fullName: token,
        phoneNumber: "+919825011111",
        role,
        accountStatus: "active",
        ngoVerificationStatus,
        createdAt: now,
        updatedAt: now,
      });
    };

    makeUser(donorId, "donor-token", "donor");
    makeUser(ngo1UserId, "ngo-1-token", "ngo", "verified");
    makeUser(ngo2UserId, "ngo-2-token", "ngo", "verified");
    makeUser(pendingNgoUserId, "pending-ngo-token", "ngo", "pending");
    makeUser(unregisteredNgoUserId, "unreg-ngo-token", "ngo", "not_applicable");
    makeUser(volunteerId, "volunteer-token", "volunteer");
    makeUser(adminId, "admin-token", "admin");

    const seedNgo = (
      id: string,
      userId: string,
      organizationName: string,
      verificationStatus: AdminNgoReviewProfile["verificationStatus"]
    ) => {
      ngoRepo.seed({
        id,
        userId,
        organizationName,
        registrationNumber: "REG-1",
        description: null,
        contactPerson: "Coordinator",
        contactPhone: "+919825011420",
        contactEmail: "internal-ngo@example.org",
        addressLine: "18 Palace Road",
        city: "Vadodara",
        district: "Raopura",
        state: "Gujarat",
        postalCode: "390001",
        location: { type: "Point", coordinates: [73.2, 22.3] },
        acceptedFoodTypes: ["vegetarian"],
        maxMealCapacity: 200,
        operatingHours: null,
        operatingDays: [],
        isCurrentlyAccepting: true,
        verificationStatus,
        verificationNotes: "INTERNAL_ADMIN_NOTE",
        verifiedAt: verificationStatus === "verified" ? now : null,
        verifiedBy: null,
        rejectedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    };

    seedNgo(ngo1Id, ngo1UserId, "Seva Kitchen 1", "verified");
    seedNgo(ngo2Id, ngo2UserId, "Seva Kitchen 2", "verified");
    seedNgo(pendingNgoId, pendingNgoUserId, "Pending Kitchen", "pending");

    listingRepo.seed({
      id: listingId,
      donorId,
      foodName: "Hot Dal & Rice Trays",
      description: "Sealed stainless trays",
      category: "cooked_meal",
      quantity: 80,
      quantityUnit: "plates",
      foodType: "vegetarian",
      preparedAt: new Date("2026-12-20T11:00:00.000Z"),
      safeUntil: new Date("2026-12-20T16:00:00.000Z"),
      pickupAddress: "Alkapuri Road, Vadodara",
      location: { type: "Point", coordinates: [73.1812, 22.3072] },
      images: [
        {
          objectKey: "users/sub-donor/food-listings/private-listing-img.jpg",
          contentType: "image/jpeg",
          size: 4096,
          uploadedAt: now,
        },
      ],
      status: "reserved",
      createdAt: now,
      updatedAt: now,
    });

    const baseReasons = {
      distanceKm: 2.5,
      foodCompatibility: "Verified",
      capacityFit: "Ok",
      remainingSafeMinutes: 240,
      heuristicNote: "Straight-line",
      breakdown: {
        proximityScore: 36,
        capacityScore: 28,
        safeWindowScore: 18,
        availabilityScore: 10,
      },
    };

    matchingRepo.seedOffer({
      id: pendingOfferNgo1Id,
      listingId,
      ngoId: ngo1Id,
      donorId,
      rank: 1,
      matchScore: 92,
      matchReasons: baseReasons,
      distanceKm: 2.5,
      estimatedTravelMinutes: null,
      status: "pending",
      offeredAt: now,
      respondedAt: null,
      expiresAt: new Date("2026-12-20T12:05:00.000Z"),
      createdAt: now,
      updatedAt: now,
    });

    matchingRepo.seedOffer({
      id: queuedOfferNgo1Id,
      listingId,
      ngoId: ngo1Id,
      donorId,
      rank: 2,
      matchScore: 84,
      matchReasons: baseReasons,
      distanceKm: 4.1,
      estimatedTravelMinutes: null,
      status: "queued",
      offeredAt: null,
      respondedAt: null,
      expiresAt: null,
      createdAt: now,
      updatedAt: now,
    });

    matchingRepo.seedOffer({
      id: otherNgoOfferId,
      listingId,
      ngoId: ngo2Id,
      donorId,
      rank: 1,
      matchScore: 90,
      matchReasons: baseReasons,
      distanceKm: 3.0,
      estimatedTravelMinutes: null,
      status: "pending",
      offeredAt: now,
      respondedAt: null,
      expiresAt: new Date("2026-12-20T12:05:00.000Z"),
      createdAt: now,
      updatedAt: now,
    });

    const pickupOtp = otpService.createOtpState({
      purpose: "pickup",
      rescueScopeId: rescueId,
      now,
    });
    const deliveryOtp = otpService.createOtpState({
      purpose: "delivery",
      rescueScopeId: rescueId,
      now,
    });

    pickupRepo.seedRescue({
      id: rescueId,
      listingId,
      offerId: pendingOfferNgo1Id,
      donorId,
      ngoId: ngo1Id,
      ngoUserId: ngo1UserId,
      volunteerId,
      assignedBy: ngo1UserId,
      assignedAt: now,
      status: "in_transit",
      pickupOtp: { ...pickupOtp.state, verifiedAt: now, encrypted: null },
      deliveryOtp: deliveryOtp.state,
      pickupProof: null,
      deliveryProof: null,
      cancelledAt: null,
      cancelledBy: null,
      cancellationReason: null,
      auditTrail: [],
      createdAt: now,
      updatedAt: now,
    });
  });

  describe("1. GET /api/v1/ngos/offers/:offerId", () => {
    it("enforces authentication, NGO role, and verified NGO status", async () => {
      assert.equal(
        (await fetch(`${baseUrl}/api/v1/ngos/offers/${pendingOfferNgo1Id}`))
          .status,
        401
      );

      for (const token of ["donor-token", "volunteer-token", "admin-token"]) {
        const res = await fetch(
          `${baseUrl}/api/v1/ngos/offers/${pendingOfferNgo1Id}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        assert.equal(res.status, 403, `Expected 403 for ${token}`);
      }

      const pendingRes = await fetch(
        `${baseUrl}/api/v1/ngos/offers/${pendingOfferNgo1Id}`,
        { headers: { Authorization: "Bearer pending-ngo-token" } }
      );
      assert.equal(pendingRes.status, 403);

      const unregRes = await fetch(
        `${baseUrl}/api/v1/ngos/offers/${pendingOfferNgo1Id}`,
        { headers: { Authorization: "Bearer unreg-ngo-token" } }
      );
      assert.equal(unregRes.status, 404);
    });

    it("returns 404 for another NGO's offer, nonexistent offer, or queued offer, and 200 with safe listing details for owning verified NGO", async () => {
      // Another NGO's offer -> 404
      const otherRes = await fetch(
        `${baseUrl}/api/v1/ngos/offers/${otherNgoOfferId}`,
        { headers: { Authorization: "Bearer ngo-1-token" } }
      );
      assert.equal(otherRes.status, 404);

      // Queued offer belonging to same NGO -> 404 (sequential queue rule)
      const queuedRes = await fetch(
        `${baseUrl}/api/v1/ngos/offers/${queuedOfferNgo1Id}`,
        { headers: { Authorization: "Bearer ngo-1-token" } }
      );
      assert.equal(queuedRes.status, 404);

      // Nonexistent offer -> 404; invalid ID -> 400
      assert.equal(
        (
          await fetch(`${baseUrl}/api/v1/ngos/offers/${oid()}`, {
            headers: { Authorization: "Bearer ngo-1-token" },
          })
        ).status,
        404
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/v1/ngos/offers/bad-id`, {
            headers: { Authorization: "Bearer ngo-1-token" },
          })
        ).status,
        400
      );

      // Owning verified NGO -> 200 with safe listing summary and zero S3 keys/OTP secrets
      const okRes = await fetch(
        `${baseUrl}/api/v1/ngos/offers/${pendingOfferNgo1Id}`,
        { headers: { Authorization: "Bearer ngo-1-token" } }
      );
      assert.equal(okRes.status, 200);
      const raw = await okRes.text();
      assert.equal(raw.includes("private-listing-img.jpg"), false);
      assert.equal(raw.includes("objectKey"), false);
      assert.equal(raw.includes("INTERNAL_ADMIN_NOTE"), false);

      const body = JSON.parse(raw) as {
        offer: {
          id: string;
          status: string;
          listing: { foodName: string; quantity: number; quantityUnit: string };
        };
      };
      assert.equal(body.offer.id, pendingOfferNgo1Id);
      assert.equal(body.offer.status, "pending");
      assert.equal(body.offer.listing.foodName, "Hot Dal & Rice Trays");
      assert.equal(body.offer.listing.quantity, 80);
      assert.equal("images" in body.offer.listing, false);
    });
  });

  describe("3. Delivery OTP Backend Authorization (/rescues/:id/delivery-otp* & /verify-delivery)", () => {
    it("blocks unauthenticated, non-NGO, unverified NGO, and unrelated verified NGOs, and allows only the receiving verified NGO", async () => {
      const otpGetUrl = `${baseUrl}/api/v1/rescues/${rescueId}/delivery-otp`;
      const otpRegenUrl = `${baseUrl}/api/v1/rescues/${rescueId}/delivery-otp/regenerate`;
      const otpVerifyUrl = `${baseUrl}/api/v1/rescues/${rescueId}/verify-delivery`;

      // Unauthenticated -> 401
      assert.equal((await fetch(otpGetUrl)).status, 401);
      assert.equal(
        (await fetch(otpRegenUrl, { method: "POST" })).status,
        401
      );
      assert.equal(
        (
          await fetch(otpVerifyUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ otp: "123456" }),
          })
        ).status,
        401
      );

      // Non-NGO roles (donor, volunteer, admin) -> 403
      for (const token of ["donor-token", "volunteer-token", "admin-token"]) {
        assert.equal(
          (
            await fetch(otpGetUrl, {
              headers: { Authorization: `Bearer ${token}` },
            })
          ).status,
          403
        );
        assert.equal(
          (
            await fetch(otpRegenUrl, {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
            })
          ).status,
          403
        );
        assert.equal(
          (
            await fetch(otpVerifyUrl, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ otp: "123456" }),
            })
          ).status,
          403
        );
      }

      // Pending NGO -> 403 NGO_NOT_VERIFIED
      assert.equal(
        (
          await fetch(otpGetUrl, {
            headers: { Authorization: "Bearer pending-ngo-token" },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(otpRegenUrl, {
            method: "POST",
            headers: { Authorization: "Bearer pending-ngo-token" },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(otpVerifyUrl, {
            method: "POST",
            headers: {
              Authorization: "Bearer pending-ngo-token",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ otp: "123456" }),
          })
        ).status,
        403
      );

      // Unrelated verified NGO (ngo-2) cannot retrieve (404), regenerate (404), or verify (403)
      assert.equal(
        (
          await fetch(otpGetUrl, {
            headers: { Authorization: "Bearer ngo-2-token" },
          })
        ).status,
        404
      );
      assert.equal(
        (
          await fetch(otpRegenUrl, {
            method: "POST",
            headers: { Authorization: "Bearer ngo-2-token" },
          })
        ).status,
        404
      );
      assert.equal(
        (
          await fetch(otpVerifyUrl, {
            method: "POST",
            headers: {
              Authorization: `Bearer ngo-2-token`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ otp: "123456" }),
          })
        ).status,
        403
      );

      // Valid receiving verified NGO (ngo-1) retrieves, regenerates, and verifies delivery OTP
      const regenRes = await fetch(otpRegenUrl, {
        method: "POST",
        headers: { Authorization: "Bearer ngo-1-token" },
      });
      assert.equal(regenRes.status, 200);

      const getRes = await fetch(otpGetUrl, {
        headers: { Authorization: "Bearer ngo-1-token" },
      });
      assert.equal(getRes.status, 200);
      const otpBody = (await getRes.json()) as { otp: string };
      assert.match(otpBody.otp, /^\d{6}$/);

      const verifyRes = await fetch(otpVerifyUrl, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: otpBody.otp }),
      });
      assert.equal(verifyRes.status, 200);
      const verifiedBody = (await verifyRes.json()) as {
        rescue: { status: string };
        listing: { status: string };
      };
      assert.equal(verifiedBody.rescue.status, "delivered");
      assert.equal(verifiedBody.listing.status, "collected");
    });
  });
});
