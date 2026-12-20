import assert from "node:assert/strict";
import http from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import type {
  AdminOpsRepository,
} from "../src/modules/admin/admin-ops.service.js";
import type {
  AdminListingFeedItem,
  AdminRescueFeedItem,
} from "../src/modules/admin/admin-ops.types.js";
import type {
  AdminListingsQuery,
  AdminRescuesQuery,
} from "../src/modules/admin/admin-ops.validation.js";
import type {
  CognitoTokenVerifier,
  VerifiedCognitoIdentity,
} from "../src/modules/auth/auth.types.js";
import type { ListingRepository } from "../src/modules/listings/listing.service.js";
import type { FoodListing } from "../src/modules/listings/listing.types.js";
import type { FoodOffer } from "../src/modules/matching/matching.types.js";
import {
  stripInternalReviewFields,
  type NgoRepository,
} from "../src/modules/ngos/ngo.service.js";
import type {
  AdminNgoReviewProfile,
  EligibleVolunteerSummary,
} from "../src/modules/ngos/ngo.types.js";
import type { EligibleVolunteersQuery } from "../src/modules/ngos/ngo.validation.js";
import type { PickupRepository } from "../src/modules/pickups/pickup.service.js";
import type {
  InternalFoodRescue,
  PublicFoodRescue,
} from "../src/modules/pickups/pickup.types.js";
import type { UserRepository } from "../src/modules/users/user.service.js";
import type { UserProfile } from "../src/modules/users/user.types.js";
import { ApiError } from "../src/utils/apiError.js";

function oid(): string {
  return new mongoose.Types.ObjectId().toHexString();
}

function createMemoryUserRepo(): UserRepository & {
  seed(u: UserProfile): void;
  getById(id: string): UserProfile | null;
  listAll(): UserProfile[];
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
    listAll() {
      return [...byId.values()].map((u) => ({ ...u }));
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

function createMemoryNgoRepo(
  userRepo: ReturnType<typeof createMemoryUserRepo>
): NgoRepository & {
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
      for (const ngo of map.values()) {
        if (ngo.userId === userId) return { ...ngo };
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
    async findEligibleVolunteers(
      query: EligibleVolunteersQuery
    ): Promise<{ volunteers: EligibleVolunteerSummary[]; total: number }> {
      const eligible = userRepo
        .listAll()
        .filter((u) => u.role === "volunteer" && u.accountStatus === "active")
        .sort((a, b) => a.fullName.localeCompare(b.fullName));
      const skip = (query.page - 1) * query.limit;
      const paged = eligible.slice(skip, skip + query.limit).map((u) => ({
        id: u.id,
        fullName: u.fullName,
        phoneNumber: u.phoneNumber,
      }));
      return { volunteers: paged, total: eligible.length };
    },
  };
}

function createMemoryListingRepo(): ListingRepository & {
  seed(l: FoodListing): void;
  listAll(): FoodListing[];
  clear(): void;
} {
  const listings = new Map<string, FoodListing>();
  return {
    seed(l) {
      listings.set(l.id, { ...l });
    },
    listAll() {
      return [...listings.values()].map((l) => ({ ...l }));
    },
    clear() {
      listings.clear();
    },
    async create() {
      throw new Error("Unused");
    },
    async findManyByDonor() {
      return { items: [], total: 0 };
    },
    async findByIdAndDonor({ listingId, donorId }) {
      const found = listings.get(listingId);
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

function createMemoryPickupRepo(
  userRepo: ReturnType<typeof createMemoryUserRepo>,
  listingRepo: ReturnType<typeof createMemoryListingRepo>
): PickupRepository & {
  seedOffer(o: FoodOffer): void;
  seedRescue(r: InternalFoodRescue): void;
  listAllRescues(): InternalFoodRescue[];
  clear(): void;
} {
  const offers = new Map<string, FoodOffer>();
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
    seedOffer(o) {
      offers.set(o.id, { ...o });
    },
    seedRescue(r) {
      rescues.set(r.id, { ...r });
    },
    listAllRescues() {
      return [...rescues.values()].map((r) => ({ ...r }));
    },
    clear() {
      offers.clear();
      rescues.clear();
    },
    async findOfferById(offerId) {
      return offers.get(offerId) ?? null;
    },
    async findListingById(listingId) {
      return (
        listingRepo.listAll().find((item) => item.id === listingId) ?? null
      );
    },
    async findUserById(userId) {
      return userRepo.getById(userId);
    },
    async findRescueById(rescueId) {
      const found = rescues.get(rescueId);
      return found ? { ...found } : null;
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
    async recordOtpFailure() {
      return null;
    },
    async regenerateOtp() {
      return null;
    },
    async completePickupVerification() {
      return null;
    },
    async completeDeliveryVerification() {
      throw new Error("Unused");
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

function createMemoryAdminOpsRepo(
  listingRepo: ReturnType<typeof createMemoryListingRepo>,
  pickupRepo: ReturnType<typeof createMemoryPickupRepo>,
  ngoRepo: ReturnType<typeof createMemoryNgoRepo>
): AdminOpsRepository {
  return {
    async findListings(
      query: AdminListingsQuery
    ): Promise<{ listings: AdminListingFeedItem[]; total: number }> {
      const filtered = listingRepo
        .listAll()
        .filter((l) => (query.status ? l.status === query.status : true))
        .filter((l) => (query.category ? l.category === query.category : true))
        .filter((l) => (query.foodType ? l.foodType === query.foodType : true))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      const skip = (query.page - 1) * query.limit;
      const pageItems = filtered.slice(skip, skip + query.limit).map((l) => ({
        id: l.id,
        donorId: l.donorId,
        foodName: l.foodName,
        category: l.category,
        quantity: l.quantity,
        quantityUnit: l.quantityUnit,
        foodType: l.foodType,
        preparedAt: l.preparedAt,
        safeUntil: l.safeUntil,
        pickupAddress: l.pickupAddress,
        status: l.status,
        imageCount: l.images.length,
        createdAt: l.createdAt,
        updatedAt: l.updatedAt,
      }));
      return { listings: pageItems, total: filtered.length };
    },

    async findRescues(
      query: AdminRescuesQuery
    ): Promise<{ rescues: AdminRescueFeedItem[]; total: number }> {
      const allListings = listingRepo.listAll();
      const filtered = pickupRepo
        .listAllRescues()
        .filter((r) => (query.status ? r.status === query.status : true))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      const skip = (query.page - 1) * query.limit;
      const paged: AdminRescueFeedItem[] = [];
      for (const r of filtered.slice(skip, skip + query.limit)) {
        const listing = allListings.find((l) => l.id === r.listingId) ?? null;
        const ngo = await ngoRepo.findById(r.ngoId);
        paged.push({
          id: r.id,
          listingId: r.listingId,
          offerId: r.offerId,
          donorId: r.donorId,
          ngoId: r.ngoId,
          ngoUserId: r.ngoUserId,
          volunteerId: r.volunteerId,
          listingFoodName: listing?.foodName ?? null,
          listingQuantity: listing?.quantity ?? null,
          listingQuantityUnit: listing?.quantityUnit ?? null,
          ngoOrganizationName: ngo?.organizationName ?? null,
          status: r.status,
          assignedAt: r.assignedAt,
          pickupVerifiedAt: r.pickupOtp.verifiedAt,
          deliveredAt: r.deliveryOtp.verifiedAt,
          cancelledAt: r.cancelledAt,
          cancellationReason: r.cancellationReason,
          pickupProofUploaded: Boolean(r.pickupProof),
          deliveryProofUploaded: Boolean(r.deliveryProof),
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        });
      }
      return { rescues: paged, total: filtered.length };
    },
  };
}

describe("Phase 4 — Frontend-Backend Compatibility Endpoints & Role Isolation", () => {
  const userRepo = createMemoryUserRepo();
  const ngoRepo = createMemoryNgoRepo(userRepo);
  const listingRepo = createMemoryListingRepo();
  const pickupRepo = createMemoryPickupRepo(userRepo, listingRepo);
  const adminOpsRepo = createMemoryAdminOpsRepo(
    listingRepo,
    pickupRepo,
    ngoRepo
  );

  const tokenIdentities = new Map<string, VerifiedCognitoIdentity>();
  const verifier: CognitoTokenVerifier = {
    async verifyAccessToken(token: string) {
      const id = tokenIdentities.get(token);
      if (!id) {
        throw new ApiError(401, "Invalid token", "INVALID_TOKEN");
      }
      return id;
    },
  };

  let server: http.Server;
  let baseUrl = "";

  const now = new Date("2026-12-20T12:00:00.000Z");

  const donorId = oid();
  const otherDonorId = oid();
  const verifiedNgoUserId = oid();
  const verifiedNgoId = oid();
  const pendingNgoUserId = oid();
  const pendingNgoId = oid();
  const rejectedNgoUserId = oid();
  const rejectedNgoId = oid();
  const unregisteredNgoUserId = oid();
  const vol1Id = oid();
  const vol2Id = oid();
  const vol3Id = oid();
  const suspendedVolId = oid();
  const otherVolunteerId = oid();
  const adminId = oid();

  const listing1Id = oid();
  const listing2Id = oid();
  const offer1Id = oid();
  const rescue1Id = oid();
  const rescue2Id = oid();

  before(async () => {
    const app = createApp({
      authVerifier: verifier,
      userRepository: userRepo,
      ngoRepository: ngoRepo,
      listingRepository: listingRepo,
      pickupRepository: pickupRepo,
      adminOpsRepository: adminOpsRepo,
      checkDatabaseReady: () => true,
      nowProvider: () => now,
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
    userRepo.clear();
    ngoRepo.clear();
    listingRepo.clear();
    pickupRepo.clear();
    tokenIdentities.clear();

    const makeUser = (
      id: string,
      token: string,
      role: UserProfile["role"],
      fullName: string,
      accountStatus: UserProfile["accountStatus"] = "active",
      ngoVerificationStatus: UserProfile["ngoVerificationStatus"] = "not_applicable",
      phoneNumber: string | null = "+919876543210"
    ) => {
      const sub = `sub-${token}`;
      tokenIdentities.set(token, {
        cognitoSub: sub,
        email: `${token}@example.org`,
        fullName,
        username: sub,
        tokenUse: "access",
        scope: [],
      });
      userRepo.seed({
        id,
        cognitoSub: sub,
        email: `${token}@example.org`,
        fullName,
        phoneNumber,
        role,
        accountStatus,
        ngoVerificationStatus,
        createdAt: now,
        updatedAt: now,
      });
    };

    makeUser(donorId, "donor-token", "donor", "Primary Donor");
    makeUser(otherDonorId, "other-donor-token", "donor", "Other Donor");
    makeUser(
      verifiedNgoUserId,
      "verified-ngo-token",
      "ngo",
      "Verified NGO Rep",
      "active",
      "verified"
    );
    makeUser(
      pendingNgoUserId,
      "pending-ngo-token",
      "ngo",
      "Pending NGO Rep",
      "active",
      "pending"
    );
    makeUser(
      rejectedNgoUserId,
      "rejected-ngo-token",
      "ngo",
      "Rejected NGO Rep",
      "active",
      "rejected"
    );
    makeUser(
      unregisteredNgoUserId,
      "unregistered-ngo-token",
      "ngo",
      "Unregistered NGO Rep",
      "active",
      "not_applicable"
    );
    makeUser(vol1Id, "vol1-token", "volunteer", "Asha Nair", "active", "not_applicable", "+919811111111");
    makeUser(vol2Id, "vol2-token", "volunteer", "Bikram Sen", "active", "not_applicable", "+919822222222");
    makeUser(vol3Id, "vol3-token", "volunteer", "Chitra Rao", "active", "not_applicable", null);
    makeUser(
      suspendedVolId,
      "suspended-vol-token",
      "volunteer",
      "Suspended Volunteer",
      "suspended",
      "not_applicable",
      "+919800000000"
    );
    makeUser(otherVolunteerId, "other-vol-token", "volunteer", "Deepak Joshi");
    makeUser(adminId, "admin-token", "admin", "Platform Admin");

    ngoRepo.seed({
      id: verifiedNgoId,
      userId: verifiedNgoUserId,
      organizationName: "Seva Kitchen Foundation",
      registrationNumber: "REG-2026-01",
      description: "Community meal distribution",
      contactPerson: "Verified NGO Rep",
      contactPhone: "+919900000001",
      contactEmail: "private-ngo@example.org",
      addressLine: "42 Winter Relief Road",
      city: "Delhi",
      district: "Central Delhi",
      state: "Delhi",
      postalCode: "110001",
      location: { type: "Point", coordinates: [77.209, 28.6139] },
      acceptedFoodTypes: ["vegetarian", "vegan"],
      maxMealCapacity: 250,
      operatingHours: null,
      operatingDays: ["monday", "tuesday"],
      isCurrentlyAccepting: true,
      verificationStatus: "verified",
      verificationNotes: "INTERNAL ADMIN NOTE: background check passed",
      verifiedAt: now,
      verifiedBy: adminId,
      rejectedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    ngoRepo.seed({
      id: pendingNgoId,
      userId: pendingNgoUserId,
      organizationName: "Pending Relief Trust",
      registrationNumber: null,
      description: null,
      contactPerson: "Pending NGO Rep",
      contactPhone: "+919900000002",
      contactEmail: null,
      addressLine: "10 North Street",
      city: "Delhi",
      district: "North Delhi",
      state: "Delhi",
      postalCode: "110007",
      location: { type: "Point", coordinates: [77.21, 28.68] },
      acceptedFoodTypes: ["vegetarian"],
      maxMealCapacity: 100,
      operatingHours: null,
      operatingDays: null,
      isCurrentlyAccepting: true,
      verificationStatus: "pending",
      verificationNotes: null,
      verifiedAt: null,
      verifiedBy: null,
      rejectedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    ngoRepo.seed({
      id: rejectedNgoId,
      userId: rejectedNgoUserId,
      organizationName: "Rejected Trust",
      registrationNumber: null,
      description: null,
      contactPerson: "Rejected NGO Rep",
      contactPhone: "+919900000003",
      contactEmail: null,
      addressLine: "99 South Street",
      city: "Delhi",
      district: "South Delhi",
      state: "Delhi",
      postalCode: "110017",
      location: { type: "Point", coordinates: [77.22, 28.53] },
      acceptedFoodTypes: ["vegetarian"],
      maxMealCapacity: 50,
      operatingHours: null,
      operatingDays: null,
      isCurrentlyAccepting: false,
      verificationStatus: "rejected",
      verificationNotes: "Invalid registration document",
      verifiedAt: null,
      verifiedBy: null,
      rejectedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    listingRepo.seed({
      id: listing1Id,
      donorId,
      foodName: "Hot Dal Rice Trays",
      description: "Freshly packed dinner meals",
      category: "cooked_meal",
      quantity: 80,
      quantityUnit: "plates",
      foodType: "vegetarian",
      preparedAt: new Date("2026-12-20T11:00:00.000Z"),
      safeUntil: new Date("2026-12-20T16:00:00.000Z"),
      pickupAddress: "Hotel Shanti, Connaught Place, Delhi",
      location: { type: "Point", coordinates: [77.2167, 28.6315] },
      images: [
        {
          objectKey: "users/sub-donor/food-listings/secret-photo.jpg",
          contentType: "image/jpeg",
          size: 4096,
          uploadedAt: now,
        },
      ],
      status: "reserved",
      createdAt: new Date("2026-12-20T11:15:00.000Z"),
      updatedAt: now,
    });

    listingRepo.seed({
      id: listing2Id,
      donorId: otherDonorId,
      foodName: "Vegetable Pulao",
      description: null,
      category: "rice",
      quantity: 25,
      quantityUnit: "kg",
      foodType: "vegan",
      preparedAt: new Date("2026-12-20T10:30:00.000Z"),
      safeUntil: new Date("2026-12-20T15:30:00.000Z"),
      pickupAddress: "Banjara Banquet, Karol Bagh, Delhi",
      location: { type: "Point", coordinates: [77.1905, 28.6519] },
      images: [],
      status: "available",
      createdAt: new Date("2026-12-20T10:40:00.000Z"),
      updatedAt: now,
    });

    pickupRepo.seedRescue({
      id: rescue1Id,
      listingId: listing1Id,
      offerId: offer1Id,
      donorId,
      ngoId: verifiedNgoId,
      ngoUserId: verifiedNgoUserId,
      volunteerId: vol1Id,
      assignedBy: verifiedNgoUserId,
      assignedAt: now,
      status: "in_transit",
      pickupOtp: {
        hash: "super-secret-pickup-hash",
        encrypted: "super-secret-pickup-ciphertext",
        expiresAt: new Date("2026-12-20T12:15:00.000Z"),
        verifiedAt: new Date("2026-12-20T12:05:00.000Z"),
        attempts: 1,
        generatedAt: now,
      },
      deliveryOtp: {
        hash: "super-secret-delivery-hash",
        encrypted: "super-secret-delivery-ciphertext",
        expiresAt: new Date("2026-12-20T12:25:00.000Z"),
        verifiedAt: null,
        attempts: 0,
        generatedAt: now,
      },
      pickupProof: {
        objectKey: "users/vol1/proofs/pickup-secret.jpg",
        contentType: "image/jpeg",
        size: 12000,
        uploadedAt: now,
        uploadedBy: vol1Id,
      },
      deliveryProof: null,
      cancelledAt: null,
      cancelledBy: null,
      cancellationReason: null,
      auditTrail: [],
      createdAt: now,
      updatedAt: now,
    });

    pickupRepo.seedRescue({
      id: rescue2Id,
      listingId: listing2Id,
      offerId: oid(),
      donorId: otherDonorId,
      ngoId: pendingNgoId,
      ngoUserId: pendingNgoUserId,
      volunteerId: vol2Id,
      assignedBy: pendingNgoUserId,
      assignedAt: new Date("2026-12-20T10:50:00.000Z"),
      status: "assigned",
      pickupOtp: {
        hash: "other-pickup-hash",
        encrypted: null,
        expiresAt: null,
        verifiedAt: null,
        attempts: 0,
        generatedAt: null,
      },
      deliveryOtp: {
        hash: "other-delivery-hash",
        encrypted: null,
        expiresAt: null,
        verifiedAt: null,
        attempts: 0,
        generatedAt: null,
      },
      pickupProof: null,
      deliveryProof: null,
      cancelledAt: null,
      cancelledBy: null,
      cancellationReason: null,
      auditTrail: [],
      createdAt: new Date("2026-12-20T10:50:00.000Z"),
      updatedAt: new Date("2026-12-20T10:50:00.000Z"),
    });
  });

  describe("A. GET /api/v1/ngos/volunteers/eligible", () => {
    it("enforces authentication and verified NGO authorization", async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/ngos/volunteers/eligible`);
      assert.equal(unauth.status, 401);

      for (const token of ["donor-token", "vol1-token", "admin-token"]) {
        const res = await fetch(`${baseUrl}/api/v1/ngos/volunteers/eligible`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        assert.equal(res.status, 403, `Expected 403 for ${token}`);
      }

      const unregisteredRes = await fetch(
        `${baseUrl}/api/v1/ngos/volunteers/eligible`,
        { headers: { Authorization: "Bearer unregistered-ngo-token" } }
      );
      assert.equal(unregisteredRes.status, 404);

      for (const token of ["pending-ngo-token", "rejected-ngo-token"]) {
        const res = await fetch(`${baseUrl}/api/v1/ngos/volunteers/eligible`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        assert.equal(res.status, 403, `Expected 403 for ${token}`);
      }
    });

    it("returns paginated active volunteers with minimal safe fields and rejects invalid query params", async () => {
      const page1Res = await fetch(
        `${baseUrl}/api/v1/ngos/volunteers/eligible?page=1&limit=2`,
        { headers: { Authorization: "Bearer verified-ngo-token" } }
      );
      assert.equal(page1Res.status, 200);
      const page1Body = (await page1Res.json()) as {
        volunteers: Array<Record<string, unknown>>;
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      };

      assert.equal(page1Body.pagination.page, 1);
      assert.equal(page1Body.pagination.limit, 2);
      assert.equal(page1Body.pagination.total, 4); // vol1, vol2, vol3, otherVolunteer (suspended excluded)
      assert.equal(page1Body.pagination.totalPages, 2);
      assert.equal(page1Body.volunteers.length, 2);

      const page2Res = await fetch(
        `${baseUrl}/api/v1/ngos/volunteers/eligible?page=2&limit=2`,
        { headers: { Authorization: "Bearer verified-ngo-token" } }
      );
      assert.equal(page2Res.status, 200);
      const page2Body = (await page2Res.json()) as {
        volunteers: Array<Record<string, unknown>>;
        pagination: { page: number; total: number; totalPages: number };
      };
      assert.equal(page2Body.pagination.page, 2);
      assert.equal(page2Body.volunteers.length, 2);

      for (const v of page1Body.volunteers) {
        assert.deepEqual(Object.keys(v).sort(), [
          "fullName",
          "id",
          "phoneNumber",
        ]);
        assert.equal("cognitoSub" in v, false);
        assert.equal("email" in v, false);
        assert.equal("accountStatus" in v, false);
      }

      const allRes = await fetch(
        `${baseUrl}/api/v1/ngos/volunteers/eligible?limit=20`,
        { headers: { Authorization: "Bearer verified-ngo-token" } }
      );
      assert.equal(allRes.status, 200);
      const allBody = (await allRes.json()) as {
        volunteers: Array<{ id: string }>;
      };
      const ids = allBody.volunteers.map((v) => v.id);
      assert.equal(ids.includes(vol1Id), true);
      assert.equal(ids.includes(suspendedVolId), false);
      assert.equal(ids.includes(donorId), false);

      const badLimit = await fetch(
        `${baseUrl}/api/v1/ngos/volunteers/eligible?limit=100`,
        { headers: { Authorization: "Bearer verified-ngo-token" } }
      );
      assert.equal(badLimit.status, 400);

      const extraParam = await fetch(
        `${baseUrl}/api/v1/ngos/volunteers/eligible?role=admin`,
        { headers: { Authorization: "Bearer verified-ngo-token" } }
      );
      assert.equal(extraParam.status, 400);
    });
  });

  describe("B. GET /api/v1/rescues/:id", () => {
    it("allows participants (donor, receiving NGO, assigned volunteer) and returns enriched non-sensitive listing & NGO destination data", async () => {
      for (const token of [
        "donor-token",
        "verified-ngo-token",
        "vol1-token",
      ]) {
        const res = await fetch(`${baseUrl}/api/v1/rescues/${rescue1Id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        assert.equal(res.status, 200, `Expected 200 for ${token}`);
        const raw = await res.text();
        assert.equal(raw.includes("super-secret-pickup-hash"), false);
        assert.equal(raw.includes("super-secret-delivery-hash"), false);
        assert.equal(raw.includes("super-secret-pickup-ciphertext"), false);
        assert.equal(raw.includes("INTERNAL ADMIN NOTE"), false);
        assert.equal(raw.includes("private-ngo@example.org"), false);
        assert.equal(raw.includes("+919900000001"), false);
        assert.equal(raw.includes("secret-photo.jpg"), false);

        const body = JSON.parse(raw) as {
          rescue: PublicFoodRescue;
          listing: Record<string, unknown>;
          ngo: Record<string, unknown>;
        };

        assert.equal(body.rescue.id, rescue1Id);
        assert.equal(body.listing.foodName, "Hot Dal Rice Trays");
        assert.equal(body.listing.quantity, 80);
        assert.equal(body.listing.quantityUnit, "plates");
        assert.equal(
          body.listing.pickupAddress,
          "Hotel Shanti, Connaught Place, Delhi"
        );
        assert.deepEqual(body.listing.location, {
          type: "Point",
          coordinates: [77.2167, 28.6315],
        });
        assert.equal("images" in body.listing, false);

        assert.equal(body.ngo.organizationName, "Seva Kitchen Foundation");
        assert.equal(body.ngo.addressLine, "42 Winter Relief Road");
        assert.equal("verificationNotes" in body.ngo, false);
        assert.equal("verifiedBy" in body.ngo, false);
        assert.equal("contactPhone" in body.ngo, false);
        assert.equal("contactEmail" in body.ngo, false);
      }
    });

    it("prevents enumeration by non-participants and keeps donor-only listing endpoint protected", async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/rescues/${rescue1Id}`);
      assert.equal(unauth.status, 401);

      for (const token of [
        "other-donor-token",
        "pending-ngo-token",
        "other-vol-token",
        "admin-token",
      ]) {
        const res = await fetch(`${baseUrl}/api/v1/rescues/${rescue1Id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        assert.equal(res.status, 404, `Expected 404 for ${token}`);
      }

      const missingRes = await fetch(`${baseUrl}/api/v1/rescues/${oid()}`, {
        headers: { Authorization: "Bearer donor-token" },
      });
      assert.equal(missingRes.status, 404);

      const invalidIdRes = await fetch(`${baseUrl}/api/v1/rescues/not-an-id`, {
        headers: { Authorization: "Bearer donor-token" },
      });
      assert.equal(invalidIdRes.status, 400);

      // Donor-only GET /api/v1/listings/:id remains restricted to the owning donor
      const volListingRes = await fetch(
        `${baseUrl}/api/v1/listings/${listing1Id}`,
        { headers: { Authorization: "Bearer vol1-token" } }
      );
      assert.equal(volListingRes.status, 403);

      const ngoListingRes = await fetch(
        `${baseUrl}/api/v1/listings/${listing1Id}`,
        { headers: { Authorization: "Bearer verified-ngo-token" } }
      );
      assert.equal(ngoListingRes.status, 403);
    });
  });

  describe("C. Admin Read-Only Operational Feeds (/api/v1/admin/listings & /api/v1/admin/rescues)", () => {
    it("enforces admin-only authorization and exposes no mutation endpoints", async () => {
      assert.equal(
        (await fetch(`${baseUrl}/api/v1/admin/listings`)).status,
        401
      );
      assert.equal(
        (await fetch(`${baseUrl}/api/v1/admin/rescues`)).status,
        401
      );

      for (const token of ["donor-token", "verified-ngo-token", "vol1-token"]) {
        assert.equal(
          (
            await fetch(`${baseUrl}/api/v1/admin/listings`, {
              headers: { Authorization: `Bearer ${token}` },
            })
          ).status,
          403
        );
        assert.equal(
          (
            await fetch(`${baseUrl}/api/v1/admin/rescues`, {
              headers: { Authorization: `Bearer ${token}` },
            })
          ).status,
          403
        );
      }

      // Ensure no moderation / deletion routes exist
      const delRes = await fetch(`${baseUrl}/api/v1/admin/listings`, {
        method: "DELETE",
        headers: { Authorization: "Bearer admin-token" },
      });
      assert.equal(delRes.status, 404);
    });

    it("returns filtered, paginated read-only listings feed without S3 objectKeys", async () => {
      const res = await fetch(
        `${baseUrl}/api/v1/admin/listings?status=reserved&category=cooked_meal&foodType=vegetarian`,
        { headers: { Authorization: "Bearer admin-token" } }
      );
      assert.equal(res.status, 200);
      const raw = await res.text();
      assert.equal(raw.includes("secret-photo.jpg"), false);
      assert.equal(raw.includes("objectKey"), false);

      const body = JSON.parse(raw) as {
        success: boolean;
        data: AdminListingFeedItem[];
        meta: { total: number; page: number; limit: number };
      };
      assert.equal(body.success, true);
      assert.equal(body.meta.total, 1);
      assert.equal(body.data.length, 1);
      assert.equal(body.data[0].id, listing1Id);
      assert.equal(body.data[0].imageCount, 1);

      const badFilter = await fetch(
        `${baseUrl}/api/v1/admin/listings?status=invalid_status`,
        { headers: { Authorization: "Bearer admin-token" } }
      );
      assert.equal(badFilter.status, 400);
    });

    it("returns filtered, paginated read-only rescues feed without OTPs or S3 objectKeys", async () => {
      const res = await fetch(
        `${baseUrl}/api/v1/admin/rescues?status=in_transit&page=1&limit=10`,
        { headers: { Authorization: "Bearer admin-token" } }
      );
      assert.equal(res.status, 200);
      const raw = await res.text();
      assert.equal(raw.includes("super-secret-pickup-hash"), false);
      assert.equal(raw.includes("super-secret-delivery-hash"), false);
      assert.equal(raw.includes("super-secret-pickup-ciphertext"), false);
      assert.equal(raw.includes("pickup-secret.jpg"), false);

      const body = JSON.parse(raw) as {
        success: boolean;
        data: AdminRescueFeedItem[];
        meta: { total: number; page: number; limit: number };
      };
      assert.equal(body.success, true);
      assert.equal(body.meta.total, 1);
      assert.equal(body.data.length, 1);
      assert.equal(body.data[0].id, rescue1Id);
      assert.equal(body.data[0].listingFoodName, "Hot Dal Rice Trays");
      assert.equal(body.data[0].ngoOrganizationName, "Seva Kitchen Foundation");
      assert.equal(body.data[0].pickupProofUploaded, true);
      assert.equal(body.data[0].deliveryProofUploaded, false);
    });
  });
});
