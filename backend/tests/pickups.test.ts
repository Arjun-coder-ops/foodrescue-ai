import assert from "node:assert/strict";
import http from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import express from "express";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import type {
  CognitoTokenVerifier,
  VerifiedCognitoIdentity,
} from "../src/modules/auth/auth.types.js";
import type { FoodListing } from "../src/modules/listings/listing.types.js";
import type { FoodOffer } from "../src/modules/matching/matching.types.js";
import {
  stripInternalReviewFields,
  type NgoRepository,
} from "../src/modules/ngos/ngo.service.js";
import type { AdminNgoReviewProfile } from "../src/modules/ngos/ngo.types.js";
import { createOtpSecurityService } from "../src/modules/pickups/otp.service.js";
import { FoodRescueModel } from "../src/modules/pickups/pickup.model.js";
import type {
  CreateRescuePersistenceData,
  PickupRepository,
} from "../src/modules/pickups/pickup.service.js";
import type {
  InternalFoodRescue,
  PublicFoodRescue,
} from "../src/modules/pickups/pickup.types.js";
import {
  createS3ObjectStorageService,
  type S3SdkAdapter,
} from "../src/modules/uploads/s3.service.js";
import type { UserRepository } from "../src/modules/users/user.service.js";
import type {
  UpdateMyProfileInput,
  UserProfile,
} from "../src/modules/users/user.types.js";
import { ApiError } from "../src/utils/apiError.js";

const TEST_OTP_SECRET = "test-otp-hmac-secret-at-least-32-chars-long";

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
    async updateProfileBySub(sub: string, updates: UpdateMyProfileInput) {
      const found = bySub.get(sub);
      if (!found) return null;
      const updated = { ...found, ...updates, updatedAt: new Date() };
      bySub.set(sub, updated);
      byId.set(found.id, updated);
      return { ...updated };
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

function createMemoryPickupRepo(
  userRepo: ReturnType<typeof createMemoryUserRepo>,
  maxAttempts = 3
): PickupRepository & {
  seedListing(l: FoodListing): void;
  seedOffer(o: FoodOffer): void;
  getListing(id: string): FoodListing | null;
  getOffer(id: string): FoodOffer | null;
  clear(): void;
} {
  const listings = new Map<string, FoodListing>();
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
      maxAttempts,
    },
    deliveryOtpStatus: {
      generated: Boolean(r.deliveryOtp.hash),
      expiresAt: r.deliveryOtp.expiresAt,
      verifiedAt: r.deliveryOtp.verifiedAt,
      attempts: r.deliveryOtp.attempts,
      maxAttempts,
    },
    pickupProof: r.pickupProof ? { ...r.pickupProof } : null,
    deliveryProof: r.deliveryProof ? { ...r.deliveryProof } : null,
    cancelledAt: r.cancelledAt,
    cancelledBy: r.cancelledBy,
    cancellationReason: r.cancellationReason,
    auditTrail: r.auditTrail.map((a) => ({ ...a })),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  });

  return {
    seedListing(l) {
      listings.set(l.id, { ...l });
    },
    seedOffer(o) {
      offers.set(o.id, { ...o });
    },
    getListing(id) {
      const found = listings.get(id);
      return found ? { ...found } : null;
    },
    getOffer(id) {
      const found = offers.get(id);
      return found ? { ...found } : null;
    },
    clear() {
      listings.clear();
      offers.clear();
      rescues.clear();
    },
    async findOfferById(offerId) {
      const found = offers.get(offerId);
      return found ? { ...found } : null;
    },
    async findListingById(listingId) {
      const found = listings.get(listingId);
      return found ? { ...found } : null;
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
            auditTrail: found.auditTrail.map((a) => ({ ...a })),
          }
        : null;
    },
    async findActiveOrDeliveredRescueByOfferId(offerId) {
      for (const r of rescues.values()) {
        if (
          r.offerId === offerId &&
          (r.status === "assigned" ||
            r.status === "in_transit" ||
            r.status === "delivered")
        ) {
          return { ...r };
        }
      }
      return null;
    },
    async createRescue(data: CreateRescuePersistenceData) {
      for (const r of rescues.values()) {
        if (
          r.offerId === data.offerId &&
          (r.status === "assigned" ||
            r.status === "in_transit" ||
            r.status === "delivered")
        ) {
          throw new ApiError(
            409,
            "An active or completed rescue already exists for this offer.",
            "RESCUE_ALREADY_EXISTS"
          );
        }
      }
      const id = data.id ?? new mongoose.Types.ObjectId().toString();
      const now = data.assignedAt;
      const internal: InternalFoodRescue = {
        id,
        listingId: data.listingId,
        offerId: data.offerId,
        donorId: data.donorId,
        ngoId: data.ngoId,
        ngoUserId: data.ngoUserId,
        volunteerId: data.volunteerId,
        assignedBy: data.assignedBy,
        assignedAt: data.assignedAt,
        status: "assigned",
        pickupOtp: { ...data.pickupOtp },
        deliveryOtp: { ...data.deliveryOtp },
        pickupOtpStatus: {
          generated: true,
          expiresAt: data.pickupOtp.expiresAt,
          verifiedAt: null,
          attempts: 0,
          maxAttempts,
        },
        deliveryOtpStatus: {
          generated: true,
          expiresAt: data.deliveryOtp.expiresAt,
          verifiedAt: null,
          attempts: 0,
          maxAttempts,
        },
        pickupProof: null,
        deliveryProof: null,
        cancelledAt: null,
        cancelledBy: null,
        cancellationReason: null,
        auditTrail: data.auditTrail.map((a) => ({ ...a })),
        createdAt: now,
        updatedAt: now,
      };
      rescues.set(id, internal);
      return toPublic(internal);
    },
    async findManyForActor({ actorField, actorId, status, page, limit }) {
      const items = Array.from(rescues.values())
        .filter(
          (r) => r[actorField] === actorId && (!status || r.status === status)
        )
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map(toPublic);
      const start = (page - 1) * limit;
      return { items: items.slice(start, start + limit), total: items.length };
    },
    async reassignVolunteer({
      rescueId,
      ngoId,
      newVolunteerId,
      actorId,
      previousVolunteerId,
      now,
    }) {
      const r = rescues.get(rescueId);
      if (
        !r ||
        r.ngoId !== ngoId ||
        r.status !== "assigned" ||
        r.pickupOtp.verifiedAt !== null
      ) {
        return null;
      }
      const updated: InternalFoodRescue = {
        ...r,
        volunteerId: newVolunteerId,
        auditTrail: [
          ...r.auditTrail,
          {
            eventType: "volunteer_reassigned",
            actorId,
            timestamp: now,
            metadata: { previousVolunteerId, newVolunteerId },
          },
        ],
        updatedAt: now,
      };
      rescues.set(rescueId, updated);
      return toPublic(updated);
    },
    async recordOtpFailure({ rescueId, purpose, actorId, now }) {
      const r = rescues.get(rescueId);
      if (!r) return null;
      const otpKey = purpose === "pickup" ? "pickupOtp" : "deliveryOtp";
      const eventType =
        purpose === "pickup"
          ? "pickup_verification_failed"
          : "delivery_verification_failed";
      const updated: InternalFoodRescue = {
        ...r,
        [otpKey]: {
          ...r[otpKey],
          attempts: r[otpKey].attempts + 1,
          lastAttemptAt: now,
        },
        auditTrail: [
          ...r.auditTrail,
          { eventType, actorId, timestamp: now },
        ],
        updatedAt: now,
      };
      rescues.set(rescueId, updated);
      return { ...updated };
    },
    async regenerateOtp({
      rescueId,
      purpose,
      expectedStatus,
      newOtpState,
      actorId,
      now,
    }) {
      const r = rescues.get(rescueId);
      if (!r) return null;
      const allowedStatuses = Array.isArray(expectedStatus)
        ? expectedStatus
        : [expectedStatus];
      const otpKey = purpose === "pickup" ? "pickupOtp" : "deliveryOtp";
      if (!allowedStatuses.includes(r.status) || r[otpKey].verifiedAt !== null) {
        return null;
      }
      const eventType =
        purpose === "pickup"
          ? "pickup_otp_regenerated"
          : "delivery_otp_regenerated";
      const updated: InternalFoodRescue = {
        ...r,
        [otpKey]: { ...newOtpState },
        auditTrail: [
          ...r.auditTrail,
          { eventType, actorId, timestamp: now },
        ],
        updatedAt: now,
      };
      rescues.set(rescueId, updated);
      return { ...updated };
    },
    async completePickupVerification({ rescueId, volunteerId, now }) {
      const r = rescues.get(rescueId);
      if (
        !r ||
        r.volunteerId !== volunteerId ||
        r.status !== "assigned" ||
        r.pickupOtp.verifiedAt !== null
      ) {
        return null;
      }
      const updated: InternalFoodRescue = {
        ...r,
        status: "in_transit",
        pickupOtp: {
          ...r.pickupOtp,
          verifiedAt: now,
          encrypted: null,
        },
        auditTrail: [
          ...r.auditTrail,
          {
            eventType: "pickup_verification_succeeded",
            actorId: volunteerId,
            timestamp: now,
          },
          {
            eventType: "pickup_completed",
            actorId: volunteerId,
            timestamp: now,
          },
        ],
        updatedAt: now,
      };
      rescues.set(rescueId, updated);
      return toPublic(updated);
    },
    async completeDeliveryVerification({
      rescueId,
      ngoId,
      listingId,
      actorId,
      now,
    }) {
      const r = rescues.get(rescueId);
      if (
        !r ||
        r.ngoId !== ngoId ||
        r.status !== "in_transit" ||
        r.deliveryOtp.verifiedAt !== null
      ) {
        throw new ApiError(
          409,
          "Rescue cannot complete delivery in its current state.",
          "INVALID_RESCUE_TRANSITION"
        );
      }
      const l = listings.get(listingId);
      if (!l || l.status !== "reserved") {
        throw new ApiError(
          409,
          "Associated listing is not in reserved state.",
          "LISTING_NOT_COLLECTABLE"
        );
      }

      const updatedRescue: InternalFoodRescue = {
        ...r,
        status: "delivered",
        deliveryOtp: {
          ...r.deliveryOtp,
          verifiedAt: now,
          encrypted: null,
        },
        auditTrail: [
          ...r.auditTrail,
          {
            eventType: "delivery_verification_succeeded",
            actorId,
            timestamp: now,
          },
          {
            eventType: "delivery_completed",
            actorId,
            timestamp: now,
          },
        ],
        updatedAt: now,
      };
      const updatedListing: FoodListing = {
        ...l,
        status: "collected",
        updatedAt: now,
      };
      rescues.set(rescueId, updatedRescue);
      listings.set(listingId, updatedListing);
      return { rescue: toPublic(updatedRescue), listing: { ...updatedListing } };
    },
    async attachProofImage({
      rescueId,
      proofField,
      proof,
      eventType,
      actorId,
      now,
    }) {
      const r = rescues.get(rescueId);
      if (!r || (r.status !== "assigned" && r.status !== "in_transit")) {
        return null;
      }
      const updated: InternalFoodRescue = {
        ...r,
        [proofField]: { ...proof },
        auditTrail: [
          ...r.auditTrail,
          {
            eventType,
            actorId,
            timestamp: now,
            metadata: {
              objectKey: proof.objectKey,
              contentType: proof.contentType,
              size: proof.size,
            },
          },
        ],
        updatedAt: now,
      };
      rescues.set(rescueId, updated);
      return toPublic(updated);
    },
    async cancelRescueAndListing({
      rescueId,
      listingId,
      actorId,
      reason,
      now,
    }) {
      const r = rescues.get(rescueId);
      if (!r || (r.status !== "assigned" && r.status !== "in_transit")) {
        throw new ApiError(
          409,
          "Rescue cannot be cancelled in its current state.",
          "INVALID_RESCUE_TRANSITION"
        );
      }
      const l = listings.get(listingId)!;
      const updatedListing: FoodListing =
        l.status === "reserved" ? { ...l, status: "cancelled", updatedAt: now } : l;
      listings.set(listingId, updatedListing);

      const updatedRescue: InternalFoodRescue = {
        ...r,
        status: "cancelled",
        cancelledAt: now,
        cancelledBy: actorId,
        cancellationReason: reason,
        pickupOtp: { ...r.pickupOtp, encrypted: null },
        deliveryOtp: { ...r.deliveryOtp, encrypted: null },
        auditTrail: [
          ...r.auditTrail,
          {
            eventType: "rescue_cancelled",
            actorId,
            timestamp: now,
            metadata: { reason },
          },
        ],
        updatedAt: now,
      };
      rescues.set(rescueId, updatedRescue);
      return { rescue: toPublic(updatedRescue), listing: { ...updatedListing } };
    },
  };
}

function createMockS3Adapter() {
  const objects = new Map<
    string,
    { contentType: string; contentLength: number; lastModified: Date }
  >();

  const adapter: S3SdkAdapter = {
    async headObject({ key }) {
      const found = objects.get(key);
      if (!found) {
        const err = new Error("NotFound") as Error & {
          name: string;
          $metadata: { httpStatusCode: number };
        };
        err.name = "NotFound";
        err.$metadata = { httpStatusCode: 404 };
        throw err;
      }
      return found;
    },
    async signPutObject({ bucket, key, contentType, expiresIn }) {
      return `https://${bucket}.s3.ap-south-1.amazonaws.com/${key}?expires=${expiresIn}&ct=${encodeURIComponent(contentType)}`;
    },
    async signGetObject({ bucket, key, expiresIn }) {
      return `https://${bucket}.s3.ap-south-1.amazonaws.com/${key}?expires=${expiresIn}&op=get`;
    },
  };

  return {
    adapter,
    putFake(key: string, contentType = "image/jpeg", contentLength = 42000) {
      objects.set(key, {
        contentType,
        contentLength,
        lastModified: new Date(),
      });
    },
    clear() {
      objects.clear();
    },
  };
}

function createMockVerifier(): CognitoTokenVerifier {
  const tokens: Record<string, VerifiedCognitoIdentity> = {
    "donor-1-token": {
      cognitoSub: "sub-donor-1",
      email: "donor1@example.org",
      fullName: "Donor One",
      username: "donor1",
      tokenUse: "access",
      scope: ["openid"],
    },
    "donor-2-token": {
      cognitoSub: "sub-donor-2",
      email: "donor2@example.org",
      fullName: "Donor Two",
      username: "donor2",
      tokenUse: "access",
      scope: ["openid"],
    },
    "ngo-1-token": {
      cognitoSub: "sub-ngo-1",
      email: "ngo1@example.org",
      fullName: "NGO One",
      username: "ngo1",
      tokenUse: "access",
      scope: ["openid"],
    },
    "ngo-2-token": {
      cognitoSub: "sub-ngo-2",
      email: "ngo2@example.org",
      fullName: "NGO Two",
      username: "ngo2",
      tokenUse: "access",
      scope: ["openid"],
    },
    "ngo-pending-token": {
      cognitoSub: "sub-ngo-pending",
      email: "pending@example.org",
      fullName: "Pending NGO",
      username: "pendingngo",
      tokenUse: "access",
      scope: ["openid"],
    },
    "vol-1-token": {
      cognitoSub: "sub-vol-1",
      email: "vol1@example.org",
      fullName: "Volunteer One",
      username: "vol1",
      tokenUse: "access",
      scope: ["openid"],
    },
    "vol-2-token": {
      cognitoSub: "sub-vol-2",
      email: "vol2@example.org",
      fullName: "Volunteer Two",
      username: "vol2",
      tokenUse: "access",
      scope: ["openid"],
    },
    "outsider-token": {
      cognitoSub: "sub-outsider",
      email: "outsider@example.org",
      fullName: "Outsider Volunteer",
      username: "outsider",
      tokenUse: "access",
      scope: ["openid"],
    },
  };

  return {
    async verifyAccessToken(token) {
      const found = tokens[token];
      if (!found) throw new ApiError(401, "Invalid token", "AUTH_INVALID_TOKEN");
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

describe("OTP security service & FoodRescue model", () => {
  it("validates OTP environment configuration and rejects weak secrets", () => {
    assert.equal(loadEnv({}).otp.isConfigured, false);
    assert.throws(
      () => loadEnv({ OTP_HMAC_SECRET: "too-short" }),
      /OTP_HMAC_SECRET/
    );
    const valid = loadEnv({ OTP_HMAC_SECRET: TEST_OTP_SECRET });
    assert.equal(valid.otp.isConfigured, true);
    assert.equal(valid.otp.expiryMinutes, 10);
    assert.equal(valid.otp.maxAttempts, 5);
  });

  it("hashes and timing-safe verifies 6-digit OTPs, throws 503 when unconfigured, and validates FoodRescueModel partial unique index", () => {
    const unconfiguredOtp = createOtpSecurityService({
      hmacSecret: undefined,
      expiryMinutes: 10,
      maxAttempts: 5,
      regenerationCooldownSeconds: 30,
      isConfigured: false,
    });
    assert.throws(
      () =>
        unconfiguredOtp.createOtpState({
          purpose: "pickup",
          rescueScopeId: "r1",
          now: new Date(),
        }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.statusCode === 503 &&
        err.code === "OTP_SERVICE_UNAVAILABLE"
    );

    const otpSvc = createOtpSecurityService({
      hmacSecret: TEST_OTP_SECRET,
      expiryMinutes: 10,
      maxAttempts: 3,
      regenerationCooldownSeconds: 30,
      isConfigured: true,
    });

    const { otp, state } = otpSvc.createOtpState({
      purpose: "pickup",
      rescueScopeId: "rescue-123",
      now: new Date(),
    });
    assert.match(otp, /^\d{6}$/);
    assert.ok(state.hash && !state.hash.includes(otp));
    assert.equal(
      otpSvc.verifyOtpHash({
        otp,
        purpose: "pickup",
        rescueScopeId: "rescue-123",
        storedHash: state.hash!,
      }),
      true
    );
    // Purpose-scoped: pickup OTP hash cannot verify as delivery OTP
    assert.equal(
      otpSvc.verifyOtpHash({
        otp,
        purpose: "delivery",
        rescueScopeId: "rescue-123",
        storedHash: state.hash!,
      }),
      false
    );

    const indexes = FoodRescueModel.schema.indexes();
    const hasActiveOfferUnique = indexes.some(
      ([fields, opts]) =>
        fields.offerId === 1 &&
        opts.unique === true &&
        Array.isArray(opts.partialFilterExpression?.status?.$in)
    );
    assert.equal(hasActiveOfferUnique, true);
  });
});

describe("Module 7 HTTP APIs: Volunteer Assignment, Pickup OTP, Delivery Verification & Proof Storage", () => {
  const userRepo = createMemoryUserRepo();
  const ngoRepo = createMemoryNgoRepo();
  const pickupRepo = createMemoryPickupRepo(userRepo, 3);
  const verifier = createMockVerifier();
  const fakeS3 = createMockS3Adapter();
  const storageService = createS3ObjectStorageService(
    {
      region: "ap-south-1",
      bucketName: "foodrescue-private-media",
      isConfigured: true,
    },
    fakeS3.adapter
  );
  const otpService = createOtpSecurityService({
    hmacSecret: TEST_OTP_SECRET,
    expiryMinutes: 10,
    maxAttempts: 3,
    regenerationCooldownSeconds: 30,
    isConfigured: true,
  });

  let currentNow = new Date("2026-12-20T12:00:00.000Z");
  let isProductionMode = false;

  const donor1Id = new mongoose.Types.ObjectId().toString();
  const donor2Id = new mongoose.Types.ObjectId().toString();
  const ngo1UserId = new mongoose.Types.ObjectId().toString();
  const ngo2UserId = new mongoose.Types.ObjectId().toString();
  const pendingNgoUserId = new mongoose.Types.ObjectId().toString();
  const vol1Id = new mongoose.Types.ObjectId().toString();
  const vol2Id = new mongoose.Types.ObjectId().toString();
  const suspendedVolId = new mongoose.Types.ObjectId().toString();
  const outsiderId = new mongoose.Types.ObjectId().toString();

  const ngo1Id = new mongoose.Types.ObjectId().toString();
  const ngo2Id = new mongoose.Types.ObjectId().toString();
  const pendingNgoId = new mongoose.Types.ObjectId().toString();

  let listingId = "";
  let acceptedOfferId = "";
  let baseUrl = "";
  let closeServer: () => Promise<void>;

  before(async () => {
    const app = createApp({
      authVerifier: verifier,
      userRepository: userRepo,
      ngoRepository: ngoRepo,
      pickupRepository: pickupRepo,
      storageService,
      otpService,
      checkDatabaseReady: () => true,
      nowProvider: () => currentNow,
      isProductionProvider: () => isProductionMode,
    });
    const started = await startServer(app);
    baseUrl = started.baseUrl;
    closeServer = started.close;
  });

  after(async () => {
    await closeServer();
  });

  beforeEach(() => {
    currentNow = new Date("2026-12-20T12:00:00.000Z");
    isProductionMode = false;
    userRepo.clear();
    ngoRepo.clear();
    pickupRepo.clear();
    fakeS3.clear();

    const seedUser = (
      id: string,
      cognitoSub: string,
      role: UserProfile["role"],
      accountStatus: UserProfile["accountStatus"] = "active",
      ngoVerificationStatus: UserProfile["ngoVerificationStatus"] = "not_applicable"
    ) => {
      userRepo.seed({
        id,
        cognitoSub,
        email: `${cognitoSub}@example.org`,
        fullName: cognitoSub,
        phoneNumber: null,
        role,
        accountStatus,
        ngoVerificationStatus,
        createdAt: currentNow,
        updatedAt: currentNow,
      });
    };

    seedUser(donor1Id, "sub-donor-1", "donor");
    seedUser(donor2Id, "sub-donor-2", "donor");
    seedUser(ngo1UserId, "sub-ngo-1", "ngo", "active", "verified");
    seedUser(ngo2UserId, "sub-ngo-2", "ngo", "active", "verified");
    seedUser(pendingNgoUserId, "sub-ngo-pending", "ngo", "active", "pending");
    seedUser(vol1Id, "sub-vol-1", "volunteer");
    seedUser(vol2Id, "sub-vol-2", "volunteer");
    seedUser(suspendedVolId, "sub-vol-suspended", "volunteer", "suspended");
    seedUser(outsiderId, "sub-outsider", "volunteer");

    const seedNgo = (
      id: string,
      userId: string,
      verificationStatus: AdminNgoReviewProfile["verificationStatus"]
    ) => {
      ngoRepo.seed({
        id,
        userId,
        organizationName: `NGO-${id.slice(-4)}`,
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
        location: { type: "Point", coordinates: [73.2, 22.3] },
        acceptedFoodTypes: ["vegetarian"],
        maxMealCapacity: 200,
        operatingHours: null,
        operatingDays: [],
        isCurrentlyAccepting: true,
        verificationStatus,
        verificationNotes: null,
        verifiedAt: verificationStatus === "verified" ? currentNow : null,
        verifiedBy: null,
        rejectedAt: null,
        createdAt: currentNow,
        updatedAt: currentNow,
      });
    };

    seedNgo(ngo1Id, ngo1UserId, "verified");
    seedNgo(ngo2Id, ngo2UserId, "verified");
    seedNgo(pendingNgoId, pendingNgoUserId, "pending");

    listingId = new mongoose.Types.ObjectId().toString();
    acceptedOfferId = new mongoose.Types.ObjectId().toString();

    pickupRepo.seedListing({
      id: listingId,
      donorId: donor1Id,
      foodName: "Evening Dal & Rice Trays",
      description: "Packed in sealed stainless pans.",
      category: "cooked_meal",
      quantity: 100,
      quantityUnit: "plates",
      foodType: "vegetarian",
      preparedAt: new Date(currentNow.getTime() - 20 * 60_000),
      safeUntil: new Date(currentNow.getTime() + 180 * 60_000),
      pickupAddress: "Alkapuri Road, Vadodara",
      location: { type: "Point", coordinates: [73.1812, 22.3072] },
      images: [],
      status: "reserved",
      createdAt: currentNow,
      updatedAt: currentNow,
    });

    pickupRepo.seedOffer({
      id: acceptedOfferId,
      listingId,
      ngoId: ngo1Id,
      donorId: donor1Id,
      rank: 1,
      matchScore: 92,
      matchReasons: {
        distanceKm: 2,
        foodCompatibility: "Verified",
        capacityFit: "Ok",
        remainingSafeMinutes: 180,
        heuristicNote: "Straight-line",
        breakdown: {
          proximityScore: 36,
          capacityScore: 26,
          safeWindowScore: 20,
          availabilityScore: 10,
        },
      },
      distanceKm: 2,
      estimatedTravelMinutes: null,
      status: "accepted",
      offeredAt: currentNow,
      respondedAt: currentNow,
      expiresAt: new Date(currentNow.getTime() + 5 * 60_000),
      createdAt: currentNow,
      updatedAt: currentNow,
    });
  });

  async function assignDefaultVolunteer(): Promise<PublicFoodRescue> {
    const res = await fetch(`${baseUrl}/api/v1/rescues`, {
      method: "POST",
      headers: {
        Authorization: "Bearer ngo-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        offerId: acceptedOfferId,
        volunteerId: vol1Id,
      }),
    });
    assert.equal(res.status, 201);
    return ((await res.json()) as { rescue: PublicFoodRescue }).rescue;
  }

  it("1–6. enforces volunteer assignment authorization, volunteer status/role checks, and duplicate rejection", async () => {
    // 2. Unverified NGO cannot assign
    const unverifiedRes = await fetch(`${baseUrl}/api/v1/rescues`, {
      method: "POST",
      headers: {
        Authorization: "Bearer ngo-pending-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ offerId: acceptedOfferId, volunteerId: vol1Id }),
    });
    assert.equal(unverifiedRes.status, 403);

    // 3. Donor cannot assign
    const donorAssignRes = await fetch(`${baseUrl}/api/v1/rescues`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ offerId: acceptedOfferId, volunteerId: vol1Id }),
    });
    assert.equal(donorAssignRes.status, 403);

    // 4. Non-volunteer user cannot be assigned
    const nonVolRes = await fetch(`${baseUrl}/api/v1/rescues`, {
      method: "POST",
      headers: {
        Authorization: "Bearer ngo-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ offerId: acceptedOfferId, volunteerId: donor1Id }),
    });
    assert.equal(nonVolRes.status, 400);

    // 5. Suspended volunteer cannot be assigned
    const suspVolRes = await fetch(`${baseUrl}/api/v1/rescues`, {
      method: "POST",
      headers: {
        Authorization: "Bearer ngo-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        offerId: acceptedOfferId,
        volunteerId: suspendedVolId,
      }),
    });
    assert.equal(suspVolRes.status, 409);

    // 1. Verified NGO assigns active volunteer successfully
    const rescue = await assignDefaultVolunteer();
    assert.equal(rescue.status, "assigned");
    assert.equal(rescue.volunteerId, vol1Id);
    assert.equal("pickupOtp" in rescue, false);
    assert.equal("deliveryOtp" in rescue, false);
    assert.equal(rescue.pickupOtpStatus.generated, true);
    assert.equal(rescue.deliveryOtpStatus.generated, true);
    assert.equal(rescue.auditTrail.length, 3);

    // 6. Duplicate assignment for the same accepted offer is rejected
    const dupRes = await fetch(`${baseUrl}/api/v1/rescues`, {
      method: "POST",
      headers: {
        Authorization: "Bearer ngo-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ offerId: acceptedOfferId, volunteerId: vol2Id }),
    });
    assert.equal(dupRes.status, 409);
  });

  it("7–10 & 17–18. enforces participant isolation and OTP retrieval rules (donor/NGO allowed in dev/test, blocked in prod, never accessible to volunteer)", async () => {
    const rescue = await assignDefaultVolunteer();

    // 7. Unauthorized volunteer cannot view another volunteer's rescue
    const outsiderView = await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}`, {
      headers: { Authorization: "Bearer outsider-token" },
    });
    assert.equal(outsiderView.status, 404);

    // Volunteer can list own rescues and view details without OTP secrets
    const volList = await fetch(`${baseUrl}/api/v1/rescues/volunteer`, {
      headers: { Authorization: "Bearer vol-1-token" },
    });
    assert.equal(volList.status, 200);
    assert.equal(
      ((await volList.json()) as { rescues: PublicFoodRescue[] }).rescues.length,
      1
    );

    // 10. Volunteer cannot retrieve plaintext pickup or delivery OTP
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp`, {
          headers: { Authorization: "Bearer vol-1-token" },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/delivery-otp`, {
          headers: { Authorization: "Bearer vol-1-token" },
        })
      ).status,
      403
    );

    // 8 & 9. Donor 1 can retrieve pickup OTP; Donor 2 cannot
    const donor1OtpRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp`,
      { headers: { Authorization: "Bearer donor-1-token" } }
    );
    assert.equal(donor1OtpRes.status, 200);
    const donor1OtpBody = (await donor1OtpRes.json()) as { otp: string };
    assert.match(donor1OtpBody.otp, /^\d{6}$/);

    const donor2OtpRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp`,
      { headers: { Authorization: "Bearer donor-2-token" } }
    );
    assert.equal(donor2OtpRes.status, 404);

    // 17 & 18. Receiving NGO 1 can retrieve delivery OTP; NGO 2 cannot
    const ngo1OtpRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/delivery-otp`,
      { headers: { Authorization: "Bearer ngo-1-token" } }
    );
    assert.equal(ngo1OtpRes.status, 200);
    const ngo1OtpBody = (await ngo1OtpRes.json()) as { otp: string };
    assert.match(ngo1OtpBody.otp, /^\d{6}$/);

    const ngo2OtpRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/delivery-otp`,
      { headers: { Authorization: "Bearer ngo-2-token" } }
    );
    assert.equal(ngo2OtpRes.status, 404);

    // Production guard prevents direct OTP retrieval
    isProductionMode = true;
    const prodPickupOtpRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp`,
      { headers: { Authorization: "Bearer donor-1-token" } }
    );
    assert.equal(prodPickupOtpRes.status, 403);
  });

  it("11–16 & 25. handles pickup OTP verification, wrong/expired/max-attempt/replay rejections, regeneration, and pre/post-pickup reassignment", async () => {
    const rescue = await assignDefaultVolunteer();

    // 25a. Reassignment allowed before pickup
    const reassignRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/reassign`,
      {
        method: "PATCH",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ volunteerId: vol2Id }),
      }
    );
    assert.equal(reassignRes.status, 200);
    assert.equal(
      ((await reassignRes.json()) as { rescue: PublicFoodRescue }).rescue
        .volunteerId,
      vol2Id
    );

    // 16. Previous volunteer (vol1) can no longer verify pickup
    const wrongVolRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/verify-pickup`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer vol-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: "000000" }),
      }
    );
    assert.equal(wrongVolRes.status, 403);

    // Retrieve pickup OTP as donor
    const otp1Res = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp`,
      { headers: { Authorization: "Bearer donor-1-token" } }
    );
    const { otp: pickupOtp1 } = (await otp1Res.json()) as { otp: string };
    const wrongOtp = pickupOtp1 === "123456" ? "654321" : "123456";

    // 12 & 14. Incorrect OTP fails and attempt limit (3) locks OTP
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/verify-pickup`, {
          method: "POST",
          headers: {
            Authorization: "Bearer vol-2-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ otp: wrongOtp }),
        })
      ).status,
      400
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/verify-pickup`, {
          method: "POST",
          headers: {
            Authorization: "Bearer vol-2-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ otp: wrongOtp }),
        })
      ).status,
      400
    );
    // 3rd wrong attempt hits limit -> 429
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/verify-pickup`, {
          method: "POST",
          headers: {
            Authorization: "Bearer vol-2-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ otp: wrongOtp }),
        })
      ).status,
      429
    );
    // Even correct OTP is now rejected until regenerated
    assert.equal(
      (
        await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/verify-pickup`, {
          method: "POST",
          headers: {
            Authorization: "Bearer vol-2-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ otp: pickupOtp1 }),
        })
      ).status,
      429
    );

    // Regenerate after cooldown (30s)
    currentNow = new Date(currentNow.getTime() + 31_000);
    const regenRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp/regenerate`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    assert.equal(regenRes.status, 200);

    // 13. Advance past 10-minute expiry -> expired OTP fails
    const otp2Res = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp`,
      { headers: { Authorization: "Bearer donor-1-token" } }
    );
    const { otp: pickupOtp2 } = (await otp2Res.json()) as { otp: string };

    currentNow = new Date(currentNow.getTime() + 11 * 60_000);
    const expiredVerify = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/verify-pickup`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer vol-2-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: pickupOtp2 }),
      }
    );
    assert.equal(expiredVerify.status, 400);
    assert.equal(
      ((await expiredVerify.json()) as { error: { code: string } }).error.code,
      "OTP_EXPIRED"
    );

    // Regenerate fresh OTP and verify successfully
    await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp/regenerate`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    const otp3Res = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp`,
      { headers: { Authorization: "Bearer donor-1-token" } }
    );
    const { otp: pickupOtp3 } = (await otp3Res.json()) as { otp: string };

    // 11. Valid pickup OTP transitions rescue to in_transit, listing stays reserved
    const verifyRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/verify-pickup`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer vol-2-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: pickupOtp3 }),
      }
    );
    assert.equal(verifyRes.status, 200);
    const verifyBody = (await verifyRes.json()) as { rescue: PublicFoodRescue };
    assert.equal(verifyBody.rescue.status, "in_transit");
    assert.ok(verifyBody.rescue.pickupOtpStatus.verifiedAt !== null);
    assert.equal(pickupRepo.getListing(listingId)?.status, "reserved");

    // 15. Replayed pickup OTP fails
    const replayRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/verify-pickup`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer vol-2-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: pickupOtp3 }),
      }
    );
    assert.equal(replayRes.status, 409);

    // 25b. Reassignment rejected after pickup
    const lateReassign = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/reassign`,
      {
        method: "PATCH",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ volunteerId: vol1Id }),
      }
    );
    assert.equal(lateReassign.status, 409);
  });

  it("19–24 & 28. enforces delivery OTP flow, listing -> collected, offer history preserved, volunteer denial, and concurrent verification safety", async () => {
    const rescue = await assignDefaultVolunteer();

    // Regenerate delivery OTP later if needed; first verify cannot skip pickup!
    const { otp: deliveryOtp } = (await (
      await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/delivery-otp`, {
        headers: { Authorization: "Bearer ngo-1-token" },
      })
    ).json()) as { otp: string };

    // 24. Cannot verify delivery while still 'assigned' (must verify pickup first)
    const skipPickupRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/verify-delivery`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: deliveryOtp }),
      }
    );
    assert.equal(skipPickupRes.status, 409);

    // Complete pickup first
    const { otp: pickupOtp } = (await (
      await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/pickup-otp`, {
        headers: { Authorization: "Bearer donor-1-token" },
      })
    ).json()) as { otp: string };
    await fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/verify-pickup`, {
      method: "POST",
      headers: {
        Authorization: "Bearer vol-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ otp: pickupOtp }),
    });

    // 22. Volunteer cannot mark delivery complete
    const volVerifyDelivery = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/verify-delivery`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer vol-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: deliveryOtp }),
      }
    );
    assert.equal(volVerifyDelivery.status, 403);

    // 19, 20, 21 & 28. Concurrent delivery verification: only one succeeds, listing -> collected, offer stays accepted
    const [d1, d2] = await Promise.all([
      fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/verify-delivery`, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: deliveryOtp }),
      }),
      fetch(`${baseUrl}/api/v1/rescues/${rescue.id}/verify-delivery`, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: deliveryOtp }),
      }),
    ]);

    const statuses = [d1.status, d2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const successRes = d1.status === 200 ? d1 : d2;
    const successBody = (await successRes.json()) as {
      rescue: PublicFoodRescue;
      listing: FoodListing;
    };
    assert.equal(successBody.rescue.status, "delivered");
    assert.equal(successBody.listing.status, "collected");
    assert.equal(pickupRepo.getListing(listingId)?.status, "collected");
    assert.equal(pickupRepo.getOffer(acceptedOfferId)?.status, "accepted");

    // 23. Replayed delivery OTP fails
    const replayDelivery = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/verify-delivery`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: deliveryOtp }),
      }
    );
    assert.equal(replayDelivery.status, 409);

    // 24b. Cancellation rejected after completed delivery
    const cancelAfterDelivered = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reason: "Attempted late cancel" }),
      }
    );
    assert.equal(cancelAfterDelivered.status, 409);
  });

  it("26 & 27. enforces S3 proof upload ownership, MIME validation, existence checks, and participant-only proof read URLs", async () => {
    const rescue = await assignDefaultVolunteer();

    // Disallowed MIME type rejected
    const badMimeRes = await fetch(
      `${baseUrl}/api/v1/uploads/rescue-proof-presigned-url`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer vol-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fileName: "script.svg",
          contentType: "image/svg+xml",
          size: 1000,
        }),
      }
    );
    assert.equal(badMimeRes.status, 400);

    // Volunteer requests valid presigned proof URL
    const presignRes = await fetch(
      `${baseUrl}/api/v1/uploads/rescue-proof-presigned-url`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer vol-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fileName: "pickup-tray.jpg",
          contentType: "image/jpeg",
          size: 42000,
        }),
      }
    );
    assert.equal(presignRes.status, 200);
    const { objectKey } = (await presignRes.json()) as { objectKey: string };
    assert.ok(objectKey.startsWith("users/sub-vol-1/rescue-proofs/"));

    // Missing S3 object cannot be attached
    const missingAttach = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-proof`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer vol-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ objectKey }),
      }
    );
    assert.equal(missingAttach.status, 400);

    // Upload fake object and attach
    fakeS3.putFake(objectKey, "image/jpeg", 42000);
    const attachRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/pickup-proof`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer vol-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ objectKey }),
      }
    );
    assert.equal(attachRes.status, 200);

    // Another user's S3 key cannot be attached by NGO
    const crossKeyAttach = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/delivery-proof`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ objectKey }),
      }
    );
    assert.equal(crossKeyAttach.status, 403);

    // 27. Donor (participant) can retrieve presigned GET URL; outsider cannot
    const donorProofUrls = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/proof-urls`,
      { headers: { Authorization: "Bearer donor-1-token" } }
    );
    assert.equal(donorProofUrls.status, 200);
    const donorProofBody = (await donorProofUrls.json()) as {
      pickupProof: { url: string; expiresIn: number } | null;
    };
    assert.ok(donorProofBody.pickupProof?.url.includes(objectKey));

    const outsiderProofUrls = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/proof-urls`,
      { headers: { Authorization: "Bearer outsider-token" } }
    );
    assert.equal(outsiderProofUrls.status, 404);
  });

  it("29. cancellation transitions rescue and listing to cancelled without reopening listing", async () => {
    const rescue = await assignDefaultVolunteer();

    const cancelRes = await fetch(
      `${baseUrl}/api/v1/rescues/${rescue.id}/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: "Kitchen power outage prevented safe reception.",
        }),
      }
    );
    assert.equal(cancelRes.status, 200);
    const cancelBody = (await cancelRes.json()) as {
      rescue: PublicFoodRescue;
      listing: FoodListing;
    };
    assert.equal(cancelBody.rescue.status, "cancelled");
    assert.equal(cancelBody.listing.status, "cancelled");
    assert.equal(pickupRepo.getListing(listingId)?.status, "cancelled");
  });
});
