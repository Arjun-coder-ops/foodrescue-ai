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
import {
  createEscalationService,
  type EscalationRepository,
} from "../src/modules/matching/escalation.service.js";
import type { MatchingRepository } from "../src/modules/matching/matching.service.js";
import type { FoodOffer } from "../src/modules/matching/matching.types.js";
import { createNgoService, type NgoRepository } from "../src/modules/ngos/ngo.service.js";
import type { AdminNgoReviewProfile, PublicNgoProfile } from "../src/modules/ngos/ngo.types.js";
import { NotificationModel } from "../src/modules/notifications/notification.model.js";
import {
  createNotificationService,
  type NotificationRepository,
} from "../src/modules/notifications/notification.service.js";
import type {
  CreateNotificationInput,
  InternalNotification,
  PublicNotification,
} from "../src/modules/notifications/notification.types.js";
import { createOtpSecurityService } from "../src/modules/pickups/otp.service.js";
import type {
  CreateRescuePersistenceData,
  PickupRepository,
} from "../src/modules/pickups/pickup.service.js";
import type {
  InternalFoodRescue,
  PublicFoodRescue,
} from "../src/modules/pickups/pickup.types.js";
import { toPublicFoodRescue } from "../src/modules/pickups/pickup.model.js";
import type { UserRepository } from "../src/modules/users/user.service.js";
import type {
  UpdateMyProfileInput,
  UserProfile,
} from "../src/modules/users/user.types.js";
import { ApiError } from "../src/utils/apiError.js";

const TEST_OTP_SECRET = "test-otp-hmac-secret-at-least-32-chars-long";

function createMemoryNotificationRepo(
  nowProvider: () => Date
): NotificationRepository & {
  clear(): void;
  getAllInternal(): InternalNotification[];
  setForceFailure(err: Error | null): void;
} {
  const byId = new Map<string, InternalNotification>();
  const byIdempotencyKey = new Map<string, string>();
  let forceFailure: Error | null = null;

  function toPublic(n: InternalNotification): PublicNotification {
    return {
      id: n.id,
      recipientId: n.recipientId,
      type: n.type,
      title: n.title,
      message: n.message,
      relatedEntityType: n.relatedEntityType,
      relatedEntityId: n.relatedEntityId,
      readAt: n.readAt,
      expiresAt: n.expiresAt,
      createdAt: n.createdAt,
    };
  }

  return {
    clear() {
      byId.clear();
      byIdempotencyKey.clear();
      forceFailure = null;
    },
    getAllInternal() {
      return Array.from(byId.values());
    },
    setForceFailure(err) {
      forceFailure = err;
    },
    async createIdempotent(input: CreateNotificationInput) {
      if (forceFailure) {
        throw forceFailure;
      }
      const existingId = byIdempotencyKey.get(input.idempotencyKey);
      if (existingId) {
        return {
          created: false,
          notification: toPublic(byId.get(existingId)!),
        };
      }
      const now = nowProvider();
      const id = new mongoose.Types.ObjectId().toString();
      const record: InternalNotification = {
        id,
        recipientId: input.recipientId,
        type: input.type,
        title: input.title,
        message: input.message,
        relatedEntityType: input.relatedEntityType,
        relatedEntityId: input.relatedEntityId,
        idempotencyKey: input.idempotencyKey,
        readAt: null,
        expiresAt: input.expiresAt ?? null,
        createdAt: now,
        updatedAt: now,
      };
      byId.set(id, record);
      byIdempotencyKey.set(input.idempotencyKey, id);
      return { created: true, notification: toPublic(record) };
    },

    async findManyForRecipient({ recipientId, page, limit, unreadOnly }) {
      const filtered = Array.from(byId.values())
        .filter(
          (n) =>
            n.recipientId === recipientId && (!unreadOnly || n.readAt === null)
        )
        .sort((a, b) => {
          const diff = b.createdAt.getTime() - a.createdAt.getTime();
          return diff !== 0 ? diff : b.id.localeCompare(a.id);
        });
      const start = (page - 1) * limit;
      return {
        items: filtered.slice(start, start + limit).map(toPublic),
        total: filtered.length,
      };
    },

    async countUnreadForRecipient(recipientId: string) {
      let count = 0;
      for (const n of byId.values()) {
        if (n.recipientId === recipientId && n.readAt === null) count += 1;
      }
      return count;
    },

    async markOneAsRead({ notificationId, recipientId, now }) {
      const existing = byId.get(notificationId);
      if (!existing || existing.recipientId !== recipientId) return null;
      if (existing.readAt === null) {
        existing.readAt = now;
        existing.updatedAt = now;
      }
      return toPublic(existing);
    },

    async markAllAsRead({ recipientId, now }) {
      let count = 0;
      for (const n of byId.values()) {
        if (n.recipientId === recipientId && n.readAt === null) {
          n.readAt = now;
          n.updatedAt = now;
          count += 1;
        }
      }
      return count;
    },
  };
}

function makeUser(
  role: UserProfile["role"],
  sub: string,
  ngoStatus: UserProfile["ngoVerificationStatus"] = "not_applicable"
): UserProfile {
  return {
    id: new mongoose.Types.ObjectId().toString(),
    cognitoSub: sub,
    email: `${sub}@secret.test`,
    fullName: `User ${sub}`,
    phoneNumber: "+919800012345",
    role,
    accountStatus: "active",
    ngoVerificationStatus: ngoStatus,
    createdAt: new Date("2026-12-01T00:00:00Z"),
    updatedAt: new Date("2026-12-01T00:00:00Z"),
  };
}

function makeNgo(
  userId: string,
  name: string,
  status: AdminNgoReviewProfile["verificationStatus"],
  coords: [number, number]
): AdminNgoReviewProfile {
  return {
    id: new mongoose.Types.ObjectId().toString(),
    userId,
    organizationName: name,
    registrationNumber: "REG-999",
    description: "Food rescue org",
    contactPerson: "Secret Manager",
    contactPhone: "+919811122233",
    contactEmail: "secret@ngo.test",
    addressLine: "12 Residency Road",
    city: "Bengaluru",
    district: "Bengaluru Urban",
    state: "Karnataka",
    postalCode: "560001",
    location: { type: "Point", coordinates: coords },
    acceptedFoodTypes: ["vegetarian", "vegan"],
    maxMealCapacity: 200,
    operatingHours: { open: "08:00", close: "22:00" },
    operatingDays: ["monday", "tuesday"],
    isCurrentlyAccepting: true,
    verificationStatus: status,
    verificationNotes: "PRIVATE_ADMIN_REJECTION_REASON_DO_NOT_LEAK",
    verifiedAt: status === "verified" ? new Date("2026-12-02T00:00:00Z") : null,
    verifiedBy: null,
    rejectedAt: null,
    createdAt: new Date("2026-12-01T00:00:00Z"),
    updatedAt: new Date("2026-12-02T00:00:00Z"),
  };
}

describe("Module 10: Notification and Communication System", () => {
  let currentNow = new Date("2026-12-20T12:00:00Z");
  const notifRepo = createMemoryNotificationRepo(() => currentNow);
  const notificationLogs: string[] = [];

  const userRepo: UserRepository & {
    seed(u: UserProfile): void;
    clear(): void;
    getById(id: string): UserProfile | null;
  } = (() => {
    const bySub = new Map<string, UserProfile>();
    const byId = new Map<string, UserProfile>();
    return {
      seed(u) {
        bySub.set(u.cognitoSub, { ...u });
        byId.set(u.id, { ...u });
      },
      clear() {
        bySub.clear();
        byId.clear();
      },
      getById(id) {
        return byId.get(id) ?? null;
      },
      async upsertFromCognitoIdentity() {
        throw new Error("Unused");
      },
      async findByCognitoSub(sub) {
        return bySub.get(sub) ?? null;
      },
      async updateProfileBySub(sub: string, updates: UpdateMyProfileInput) {
        const u = bySub.get(sub);
        if (!u) return null;
        const updated = { ...u, ...updates, updatedAt: currentNow };
        bySub.set(sub, updated);
        byId.set(u.id, updated);
        return updated;
      },
    };
  })();

  const ngoStore = new Map<string, AdminNgoReviewProfile>();
  const ngoRepo: NgoRepository = {
    async createWithUserSync() {
      throw new Error("Unused");
    },
    async findByUserId(userId) {
      for (const n of ngoStore.values()) {
        if (n.userId === userId) return { ...n };
      }
      return null;
    },
    async findById(ngoId) {
      const found = ngoStore.get(ngoId);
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
    async findVerifiedById() {
      return null;
    },
    async findManyForAdmin() {
      return { items: [], total: 0 };
    },
    async approveWithUserSync({ ngoId, adminUserId }) {
      const existing = ngoStore.get(ngoId);
      if (!existing || existing.verificationStatus !== "pending") return null;
      existing.verificationStatus = "verified";
      existing.verifiedAt = currentNow;
      existing.verifiedBy = adminUserId;
      existing.updatedAt = currentNow;
      return { ...existing };
    },
    async rejectWithUserSync({ ngoId, reason }) {
      const existing = ngoStore.get(ngoId);
      if (!existing || existing.verificationStatus === "rejected") return null;
      existing.verificationStatus = "rejected";
      existing.verificationNotes = reason;
      existing.rejectedAt = currentNow;
      existing.updatedAt = currentNow;
      return { ...existing };
    },
  };

  const listingStore = new Map<string, FoodListing>();
  const listingRepo: ListingRepository = {
    async create(data) {
      const id = new mongoose.Types.ObjectId().toString();
      const l: FoodListing = {
        id,
        donorId: data.donorId,
        foodName: data.foodName,
        description: data.description,
        category: data.category,
        quantity: data.quantity,
        quantityUnit: data.quantityUnit,
        foodType: data.foodType,
        preparedAt: data.preparedAt,
        safeUntil: data.safeUntil,
        pickupAddress: data.pickupAddress,
        location: data.location,
        images: data.images,
        status: "available",
        createdAt: currentNow,
        updatedAt: currentNow,
      };
      listingStore.set(id, l);
      return l;
    },
    async findByIdAndDonor({ listingId, donorId }) {
      const l = listingStore.get(listingId);
      return l && l.donorId === donorId ? { ...l } : null;
    },
    async listByDonor() {
      return { items: [], total: 0 };
    },
    async updateByIdAndDonor() {
      return null;
    },
    async cancelByIdAndDonor() {
      return null;
    },
  };

  const offerStore = new Map<string, FoodOffer>();
  const matchingRepo: MatchingRepository = {
    async findEligibleNgoCandidatesNearPoint() {
      return Array.from(ngoStore.values())
        .filter((n) => n.verificationStatus === "verified")
        .map((ngo, idx) => ({
          ngo: ngo as PublicNgoProfile,
          distanceKm: idx + 1,
        }));
    },
    async findListingById(listingId) {
      const l = listingStore.get(listingId);
      return l ? { ...l } : null;
    },
    async findOffersByListingId() {
      return [];
    },
    async findOffersByNgoId() {
      return { items: [], total: 0 };
    },
    async createCandidateOffers(_listingId, items, options) {
      const created: FoodOffer[] = items.map((item, idx) => {
        const id = new mongoose.Types.ObjectId().toString();
        const isFirst = idx === 0;
        const offer: FoodOffer = {
          ...item,
          id,
          rank: idx + 1,
          status: isFirst ? "pending" : "queued",
          offeredAt: isFirst ? options.now : null,
          respondedAt: null,
          expiresAt: isFirst ? options.pendingExpiresAt : null,
          createdAt: options.now,
          updatedAt: options.now,
        };
        offerStore.set(id, offer);
        return { ...offer };
      });
      return created;
    },
    async findOfferByIdAndNgoId({ offerId, ngoId }) {
      const o = offerStore.get(offerId);
      return o && o.ngoId === ngoId ? { ...o } : null;
    },
    async markOfferExpiredIfPending({ offerId, ngoId, now }) {
      const o = offerStore.get(offerId);
      if (!o || o.ngoId !== ngoId || o.status !== "pending") return null;
      o.status = "expired";
      o.respondedAt = now;
      return { ...o };
    },
    async acceptOfferAndReserveListing({ offerId, ngoId, listingId, now }) {
      const o = offerStore.get(offerId);
      const l = listingStore.get(listingId);
      if (!o || !l || o.ngoId !== ngoId || o.status !== "pending" || l.status !== "available") {
        throw new ApiError(409, "Cannot accept offer.", "CONFLICT");
      }
      o.status = "accepted";
      o.respondedAt = now;
      l.status = "reserved";
      for (const other of offerStore.values()) {
        if (
          other.listingId === listingId &&
          other.id !== offerId &&
          (other.status === "pending" || other.status === "queued")
        ) {
          other.status = "cancelled";
          other.respondedAt = now;
        }
      }
      return { offer: { ...o }, listing: { ...l } };
    },
    async rejectOfferByNgo({ offerId, ngoId, now }) {
      const o = offerStore.get(offerId);
      if (!o || o.ngoId !== ngoId || o.status !== "pending") return null;
      o.status = "rejected";
      o.respondedAt = now;
      return { ...o };
    },
    async activateNextQueuedOfferForListing({ listingId, now, expiresAt }) {
      const next = Array.from(offerStore.values())
        .filter((o) => o.listingId === listingId && o.status === "queued")
        .sort((a, b) => a.rank - b.rank)[0];
      if (!next) return null;
      next.status = "pending";
      next.offeredAt = now;
      next.expiresAt = expiresAt;
      return { ...next };
    },
  };

  const rescueStore = new Map<string, InternalFoodRescue>();
  const pickupRepo: PickupRepository = {
    async findOfferById(offerId) {
      return offerStore.get(offerId) ?? null;
    },
    async findListingById(listingId) {
      return listingStore.get(listingId) ?? null;
    },
    async findUserById(userId) {
      return userRepo.getById(userId);
    },
    async findRescueById(rescueId) {
      const r = rescueStore.get(rescueId);
      return r ? { ...r } : null;
    },
    async findActiveOrDeliveredRescueByOfferId(offerId) {
      for (const r of rescueStore.values()) {
        if (r.offerId === offerId && ["assigned", "in_transit", "delivered"].includes(r.status)) {
          return r;
        }
      }
      return null;
    },
    async createRescue(data: CreateRescuePersistenceData): Promise<PublicFoodRescue> {
      const id = data.id ?? new mongoose.Types.ObjectId().toString();
      const record: InternalFoodRescue = {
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
        pickupOtp: data.pickupOtp,
        deliveryOtp: data.deliveryOtp,
        pickupOtpStatus: {
          generated: true,
          expiresAt: data.pickupOtp.expiresAt,
          verifiedAt: null,
          attempts: 0,
          maxAttempts: 5,
        },
        deliveryOtpStatus: {
          generated: true,
          expiresAt: data.deliveryOtp.expiresAt,
          verifiedAt: null,
          attempts: 0,
          maxAttempts: 5,
        },
        pickupProof: null,
        deliveryProof: null,
        cancelledAt: null,
        cancelledBy: null,
        cancellationReason: null,
        auditTrail: data.auditTrail,
        createdAt: data.assignedAt,
        updatedAt: data.assignedAt,
      };
      rescueStore.set(id, record);
      return toPublicFoodRescue(record);
    },
    async findManyForActor() {
      return { items: [], total: 0 };
    },
    async reassignVolunteer({ rescueId, ngoId, newVolunteerId, now }) {
      const r = rescueStore.get(rescueId);
      if (!r || r.ngoId !== ngoId || r.status !== "assigned") return null;
      r.volunteerId = newVolunteerId;
      r.updatedAt = now;
      return toPublicFoodRescue(r);
    },
    async recordOtpFailure() {
      return null;
    },
    async regenerateOtp() {
      return null;
    },
    async completePickupVerification({ rescueId, volunteerId, now }) {
      const r = rescueStore.get(rescueId);
      if (!r || r.volunteerId !== volunteerId || r.status !== "assigned") return null;
      r.status = "in_transit";
      r.pickupOtp.verifiedAt = now;
      r.updatedAt = now;
      return toPublicFoodRescue(r);
    },
    async completeDeliveryVerification({ rescueId, ngoId, listingId, now }) {
      const r = rescueStore.get(rescueId);
      const l = listingStore.get(listingId);
      if (!r || !l || r.ngoId !== ngoId || r.status !== "in_transit") {
        throw new ApiError(409, "Invalid state", "CONFLICT");
      }
      r.status = "delivered";
      r.deliveryOtp.verifiedAt = now;
      r.updatedAt = now;
      l.status = "collected";
      return { rescue: toPublicFoodRescue(r), listing: { ...l } };
    },
    async attachProofImage() {
      return null;
    },
    async cancelRescueAndListing({ rescueId, listingId, actorId, reason, now }) {
      const r = rescueStore.get(rescueId);
      const l = listingStore.get(listingId);
      if (!r || !l) throw new ApiError(404, "Not found", "NOT_FOUND");
      r.status = "cancelled";
      r.cancelledAt = now;
      r.cancelledBy = actorId;
      r.cancellationReason = reason;
      l.status = "cancelled";
      return { rescue: toPublicFoodRescue(r), listing: { ...l } };
    },
  };

  let donor1: UserProfile;
  let ngoUser1: UserProfile;
  let ngoUser2: UserProfile;
  let ngoPendingUser: UserProfile;
  let volunteer1: UserProfile;
  let volunteer2: UserProfile;
  let adminUser: UserProfile;
  let ngo1: AdminNgoReviewProfile;
  let ngo2: AdminNgoReviewProfile;
  let pendingNgo: AdminNgoReviewProfile;

  let server: http.Server;
  let baseUrl = "";
  const otpService = createOtpSecurityService({
    hmacSecret: TEST_OTP_SECRET,
    expiryMinutes: 10,
    maxAttempts: 5,
    regenerationCooldownSeconds: 0,
    isConfigured: true,
  });

  const notificationService = createNotificationService({
    repository: notifRepo,
    checkDatabaseReady: () => true,
    nowProvider: () => currentNow,
    logger: {
      info: (msg) => notificationLogs.push(msg),
      warn: (msg) => notificationLogs.push(msg),
      error: (msg) => notificationLogs.push(msg),
    },
  });

  const authVerifier: CognitoTokenVerifier = {
    async verifyAccessToken(token: string): Promise<VerifiedCognitoIdentity> {
      const map: Record<string, UserProfile> = {
        "tok-donor-1": donor1,
        "tok-ngo-1": ngoUser1,
        "tok-ngo-2": ngoUser2,
        "tok-ngo-pending": ngoPendingUser,
        "tok-vol-1": volunteer1,
        "tok-vol-2": volunteer2,
        "tok-admin": adminUser,
      };
      const u = map[token];
      if (!u) throw new ApiError(401, "Invalid token", "INVALID_TOKEN");
      return {
        cognitoSub: u.cognitoSub,
        email: u.email,
        fullName: u.fullName,
        tokenUse: "access",
      };
    },
  };

  before(async () => {
    const app = createApp({
      authVerifier,
      userRepository: userRepo,
      ngoRepository: ngoRepo,
      listingRepository: listingRepo,
      matchingRepository: matchingRepo,
      pickupRepository: pickupRepo,
      notificationRepository: notifRepo,
      notificationService,
      otpService,
      checkDatabaseReady: () => true,
      nowProvider: () => currentNow,
      isProductionProvider: () => false,
    });

    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  beforeEach(() => {
    currentNow = new Date("2026-12-20T12:00:00Z");
    userRepo.clear();
    ngoStore.clear();
    listingStore.clear();
    offerStore.clear();
    rescueStore.clear();
    notifRepo.clear();
    notificationLogs.length = 0;

    donor1 = makeUser("donor", "donor-1");
    ngoUser1 = makeUser("ngo", "ngo-1", "verified");
    ngoUser2 = makeUser("ngo", "ngo-2", "verified");
    ngoPendingUser = makeUser("ngo", "ngo-pending", "pending");
    volunteer1 = makeUser("volunteer", "vol-1");
    volunteer2 = makeUser("volunteer", "vol-2");
    adminUser = makeUser("admin", "admin-1");

    for (const u of [
      donor1,
      ngoUser1,
      ngoUser2,
      ngoPendingUser,
      volunteer1,
      volunteer2,
      adminUser,
    ]) {
      userRepo.seed(u);
    }

    ngo1 = makeNgo(ngoUser1.id, "Seva Trust", "verified", [77.5946, 12.9716]);
    ngo2 = makeNgo(ngoUser2.id, "Care Kitchen", "verified", [77.61, 12.98]);
    pendingNgo = makeNgo(ngoPendingUser.id, "New Hope NGO", "pending", [77.62, 12.99]);
    ngoStore.set(ngo1.id, ngo1);
    ngoStore.set(ngo2.id, ngo2);
    ngoStore.set(pendingNgo.id, pendingNgo);
  });

  async function reqJson(
    path: string,
    opts: { method?: string; token?: string; body?: unknown } = {}
  ) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const body = (await res.json()) as Record<string, unknown>;
    return { status: res.status, body };
  }

  async function seedAvailableListing(): Promise<FoodListing> {
    return listingRepo.create({
      donorId: donor1.id,
      foodName: "Hot Vegetable Khichdi",
      description: "Warm meals",
      category: "rice",
      quantity: 30,
      quantityUnit: "plates",
      foodType: "vegetarian",
      preparedAt: new Date("2026-12-20T11:30:00Z"),
      safeUntil: new Date("2026-12-20T18:00:00Z"),
      pickupAddress: "100 Feet Road, Indiranagar",
      location: { type: "Point", coordinates: [77.5946, 12.9716] },
      images: [],
    });
  }

  it("1. defines required NotificationModel indexes including unique idempotencyKey", () => {
    const indexes = NotificationModel.schema.indexes();
    assert.ok(
      indexes.some(
        ([fields]) => fields.recipientId === 1 && fields.createdAt === -1
      )
    );
    assert.ok(
      indexes.some(
        ([fields]) =>
          fields.recipientId === 1 &&
          fields.readAt === 1 &&
          fields.createdAt === -1
      )
    );
    assert.ok(
      indexes.some(
        ([fields, opts]) => fields.idempotencyKey === 1 && opts?.unique === true
      )
    );
  });

  it("3 & 4. enforces idempotency for repeated and concurrent duplicate domain events", async () => {
    const offerId = new mongoose.Types.ObjectId().toString();
    await Promise.all([
      notificationService.notifyOfferReceived({
        ngoUserId: ngoUser1.id,
        offerId,
        listingFoodName: "Rice",
      }),
      notificationService.notifyOfferReceived({
        ngoUserId: ngoUser1.id,
        offerId,
        listingFoodName: "Rice",
      }),
      notificationService.notifyOfferReceived({
        ngoUserId: ngoUser1.id,
        offerId,
        listingFoodName: "Rice",
      }),
    ]);

    const res = await reqJson("/notifications", { token: "tok-ngo-1" });
    assert.equal(res.status, 200);
    const items = res.body.data as PublicNotification[];
    assert.equal(items.length, 1);
    assert.equal(items[0]?.type, "food_offer_received");
  });

  it("2, 5, 6, 7, 8, 18. emits accurate lifecycle notifications (pending-only NGO offer, accept, assign, reassign, pickup, delivery) without leaking secrets", async () => {
    const listing = await seedAvailableListing();

    // 5. Generate matches: Rank #1 (pending) notified, Rank #2 (queued) NOT notified
    const matchRes = await reqJson(`/listings/${listing.id}/match`, {
      method: "POST",
      token: "tok-donor-1",
    });
    assert.equal(matchRes.status, 200);

    const ngo1NotifsAfterMatch = await reqJson("/notifications", {
      token: "tok-ngo-1",
    });
    assert.equal((ngo1NotifsAfterMatch.body.data as PublicNotification[]).length, 1);
    assert.equal(
      (ngo1NotifsAfterMatch.body.data as PublicNotification[])[0]?.type,
      "food_offer_received"
    );

    const ngo2NotifsAfterMatch = await reqJson("/notifications", {
      token: "tok-ngo-2",
    });
    assert.equal((ngo2NotifsAfterMatch.body.data as PublicNotification[]).length, 0);

    const pendingOffer = Array.from(offerStore.values()).find(
      (o) => o.status === "pending"
    )!;

    // 6. NGO accepts offer -> donor receives food_offer_accepted
    const acceptRes = await reqJson(`/ngos/offers/${pendingOffer.id}/accept`, {
      method: "POST",
      token: "tok-ngo-1",
    });
    assert.equal(acceptRes.status, 200);

    // 7. Assign volunteer1 -> volunteer1 receives rescue_assigned
    const assignRes = await reqJson("/rescues", {
      method: "POST",
      token: "tok-ngo-1",
      body: {
        offerId: pendingOffer.id,
        volunteerId: volunteer1.id,
      },
    });
    assert.equal(assignRes.status, 201);
    const rescueId = (assignRes.body.rescue as Record<string, unknown>)
      .id as string;

    // 8. Reassign volunteer1 -> volunteer2
    currentNow = new Date(currentNow.getTime() + 5000);
    const reassignRes = await reqJson(`/rescues/${rescueId}/reassign`, {
      method: "PATCH",
      token: "tok-ngo-1",
      body: { volunteerId: volunteer2.id },
    });
    assert.equal(reassignRes.status, 200);

    // Pickup OTP verification -> donor + ngoUser1 receive pickup_verified
    const pickupOtpRes = await reqJson(`/rescues/${rescueId}/pickup-otp`, {
      token: "tok-donor-1",
    });
    const pickupOtp = pickupOtpRes.body.otp as string;

    currentNow = new Date(currentNow.getTime() + 10_000);
    const verifyPickupRes = await reqJson(`/rescues/${rescueId}/verify-pickup`, {
      method: "POST",
      token: "tok-vol-2",
      body: { otp: pickupOtp },
    });
    assert.equal(verifyPickupRes.status, 200);

    // Delivery OTP verification -> donor + volunteer2 receive delivery_completed
    const deliveryOtpRes = await reqJson(`/rescues/${rescueId}/delivery-otp`, {
      token: "tok-ngo-1",
    });
    const deliveryOtp = deliveryOtpRes.body.otp as string;

    currentNow = new Date(currentNow.getTime() + 10_000);
    const verifyDeliveryRes = await reqJson(
      `/rescues/${rescueId}/verify-delivery`,
      {
        method: "POST",
        token: "tok-ngo-1",
        body: { otp: deliveryOtp },
      }
    );
    assert.equal(verifyDeliveryRes.status, 200);

    // Assert final recipient notification sets
    const donorNotifs = (
      await reqJson("/notifications", { token: "tok-donor-1" })
    ).body.data as PublicNotification[];
    assert.deepEqual(
      donorNotifs.map((n) => n.type).sort(),
      ["delivery_completed", "food_offer_accepted", "pickup_verified"]
    );

    const ngo1Notifs = (
      await reqJson("/notifications", { token: "tok-ngo-1" })
    ).body.data as PublicNotification[];
    assert.deepEqual(
      ngo1Notifs.map((n) => n.type).sort(),
      ["food_offer_received", "pickup_verified"]
    );

    const vol1Notifs = (
      await reqJson("/notifications", { token: "tok-vol-1" })
    ).body.data as PublicNotification[];
    assert.deepEqual(
      vol1Notifs.map((n) => n.type).sort(),
      ["rescue_assigned", "rescue_reassigned"]
    );

    const vol2Notifs = (
      await reqJson("/notifications", { token: "tok-vol-2" })
    ).body.data as PublicNotification[];
    assert.deepEqual(
      vol2Notifs.map((n) => n.type).sort(),
      ["delivery_completed", "rescue_assigned"]
    );

    // 18. Ensure zero OTPs, idempotencyKeys, or private info in responses
    const serialized = JSON.stringify([
      donorNotifs,
      ngo1Notifs,
      vol1Notifs,
      vol2Notifs,
    ]);
    assert.equal(serialized.includes(pickupOtp), false);
    assert.equal(serialized.includes(deliveryOtp), false);
    assert.equal(serialized.includes("idempotencyKey"), false);
    assert.equal(serialized.includes("@secret.test"), false);
    assert.equal(serialized.includes("+9198"), false);
  });

  it("2 & 6 & 10. notifies donor on offer rejection and relevant participants on rescue cancellation, with zero notifications on failed transitions", async () => {
    const listing = await seedAvailableListing();
    await reqJson(`/listings/${listing.id}/match`, {
      method: "POST",
      token: "tok-donor-1",
    });

    const offer1 = Array.from(offerStore.values()).find(
      (o) => o.status === "pending"
    )!;
    // Reject offer -> donor gets food_offer_rejected
    const rejectRes = await reqJson(`/ngos/offers/${offer1.id}/reject`, {
      method: "POST",
      token: "tok-ngo-1",
    });
    assert.equal(rejectRes.status, 200);

    let donorNotifs = (
      await reqJson("/notifications", { token: "tok-donor-1" })
    ).body.data as PublicNotification[];
    assert.equal(donorNotifs.length, 1);
    assert.equal(donorNotifs[0]?.type, "food_offer_rejected");

    // Failed acceptance of rejected offer creates NO notification
    const failedAccept = await reqJson(`/ngos/offers/${offer1.id}/accept`, {
      method: "POST",
      token: "tok-ngo-1",
    });
    assert.equal(failedAccept.status, 409);
    donorNotifs = (
      await reqJson("/notifications", { token: "tok-donor-1" })
    ).body.data as PublicNotification[];
    assert.equal(donorNotifs.length, 1);

    // Manually activate queued offer2, accept, assign vol1, then NGO cancels -> donor + vol1 notified (NOT cancelling NGO)
    const offer2 = Array.from(offerStore.values()).find(
      (o) => o.status === "queued"
    )!;
    offer2.status = "pending";
    offer2.expiresAt = new Date(currentNow.getTime() + 5 * 60_000);
    await reqJson(`/ngos/offers/${offer2.id}/accept`, {
      method: "POST",
      token: "tok-ngo-2",
    });
    const assignRes = await reqJson("/rescues", {
      method: "POST",
      token: "tok-ngo-2",
      body: { offerId: offer2.id, volunteerId: volunteer1.id },
    });
    const rescueId = (assignRes.body.rescue as Record<string, unknown>)
      .id as string;

    const cancelRes = await reqJson(`/rescues/${rescueId}/cancel`, {
      method: "POST",
      token: "tok-ngo-2",
      body: { reason: "Private shelter reason" },
    });
    assert.equal(cancelRes.status, 200);

    const donorCancelled = (
      await reqJson("/notifications", { token: "tok-donor-1" })
    ).body.data as PublicNotification[];
    assert.ok(donorCancelled.some((n) => n.type === "rescue_cancelled"));
    assert.equal(
      JSON.stringify(donorCancelled).includes("Private shelter reason"),
      false
    );

    const volCancelled = (
      await reqJson("/notifications", { token: "tok-vol-1" })
    ).body.data as PublicNotification[];
    assert.ok(volCancelled.some((n) => n.type === "rescue_cancelled"));

    const cancellingNgoNotifs = (
      await reqJson("/notifications", { token: "tok-ngo-2" })
    ).body.data as PublicNotification[];
    assert.equal(
      cancellingNgoNotifs.some((n) => n.type === "rescue_cancelled"),
      false
    );
  });

  it("9 & 10 & 18. emits safe NGO verification approval/rejection notifications without leaking admin notes, and skips on failed/rejected state", async () => {
    const ngoSvc = createNgoService({
      checkDatabaseReady: () => true,
      repository: ngoRepo,
      notificationService,
    });

    // Reject with confidential reason -> NGO gets safe message without reason string
    await ngoSvc.rejectNgo({
      ngoId: pendingNgo.id,
      adminUserId: adminUser.id,
      reason: "CONFIDENTIAL_TAX_DISCREPANCY_CODE_77",
    });

    const rejectedNotifs = (
      await reqJson("/notifications", { token: "tok-ngo-pending" })
    ).body.data as PublicNotification[];
    assert.equal(rejectedNotifs.length, 1);
    assert.equal(rejectedNotifs[0]?.type, "ngo_verification_rejected");
    assert.equal(
      JSON.stringify(rejectedNotifs).includes("CONFIDENTIAL_TAX_DISCREPANCY"),
      false
    );

    // Failed approval of rejected NGO does NOT create approval notification
    await assert.rejects(
      () =>
        ngoSvc.approveNgo({
          ngoId: pendingNgo.id,
          adminUserId: adminUser.id,
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409
    );

    // Reset to pending and approve -> NGO receives ngo_verification_approved
    pendingNgo.verificationStatus = "pending";
    await ngoSvc.approveNgo({
      ngoId: pendingNgo.id,
      adminUserId: adminUser.id,
    });
    const finalNgoNotifs = (
      await reqJson("/notifications", { token: "tok-ngo-pending" })
    ).body.data as PublicNotification[];
    assert.ok(
      finalNgoNotifs.some((n) => n.type === "ngo_verification_approved")
    );
  });

  it("19. escalation worker emits timeout, next-NGO activation, and listing expiry once without duplicates across repeated cycles", async () => {
    const listing = await seedAvailableListing();
    await reqJson(`/listings/${listing.id}/match`, {
      method: "POST",
      token: "tok-donor-1",
    });

    const escalationRepo: EscalationRepository = {
      async findExpiredAvailableListings({ now }) {
        return Array.from(listingStore.values()).filter(
          (l) => l.status === "available" && l.safeUntil <= now
        );
      },
      async expireListingAndOpenOffers({ listingId, now }) {
        const l = listingStore.get(listingId);
        let listingExpired = false;
        if (l && l.status === "available" && l.safeUntil <= now) {
          l.status = "expired";
          listingExpired = true;
        }
        let offersExpiredCount = 0;
        for (const o of offerStore.values()) {
          if (
            o.listingId === listingId &&
            (o.status === "pending" || o.status === "queued")
          ) {
            o.status = "expired";
            o.respondedAt = now;
            offersExpiredCount += 1;
          }
        }
        return { listingExpired, offersExpiredCount };
      },
      async findTimedOutPendingOffers({ now }) {
        return Array.from(offerStore.values()).filter(
          (o) =>
            o.status === "pending" && o.expiresAt !== null && o.expiresAt <= now
        );
      },
      async expirePendingOfferIfTimedOut({ offerId, now }) {
        const o = offerStore.get(offerId);
        if (!o || o.status !== "pending" || !o.expiresAt || o.expiresAt > now) {
          return null;
        }
        o.status = "expired";
        o.respondedAt = now;
        return { ...o };
      },
      async findListingIdsAwaitingActivation() {
        return [];
      },
      async findListingById(id) {
        return listingStore.get(id) ?? null;
      },
      async closeRemainingOffersForUnavailableListing() {
        return 0;
      },
      async findPendingOfferForListing(listingId) {
        return (
          Array.from(offerStore.values()).find(
            (o) => o.listingId === listingId && o.status === "pending"
          ) ?? null
        );
      },
      async findNextQueuedOfferForListing(listingId) {
        return (
          Array.from(offerStore.values())
            .filter((o) => o.listingId === listingId && o.status === "queued")
            .sort((a, b) => a.rank - b.rank)[0] ?? null
        );
      },
      async expireQueuedOffer() {
        return null;
      },
      async activateQueuedOfferIfAvailable({
        listingId,
        offerId,
        now,
        expiresAt,
      }) {
        const o = offerStore.get(offerId);
        const l = listingStore.get(listingId);
        if (!o || !l || l.status !== "available" || o.status !== "queued") {
          return null;
        }
        o.status = "pending";
        o.offeredAt = now;
        o.expiresAt = expiresAt;
        return { ...o };
      },
    };

    const escalationSvc = createEscalationService({
      checkDatabaseReady: () => true,
      repository: escalationRepo,
      notificationService,
      resolveNgoUserId: async (ngoId) => ngoStore.get(ngoId)?.userId ?? null,
      nowProvider: () => currentNow,
      logger: { info() {}, warn() {}, error() {} },
    });

    // Advance 6 minutes -> offer1 expires, offer2 activates
    currentNow = new Date(currentNow.getTime() + 6 * 60_000);
    await escalationSvc.runEscalationCycle();
    await escalationSvc.runEscalationCycle(); // repeated run

    const ngo1Notifs = (
      await reqJson("/notifications", { token: "tok-ngo-1" })
    ).body.data as PublicNotification[];
    assert.deepEqual(
      ngo1Notifs.map((n) => n.type).sort(),
      ["food_offer_expired", "food_offer_received"]
    );

    const ngo2Notifs = (
      await reqJson("/notifications", { token: "tok-ngo-2" })
    ).body.data as PublicNotification[];
    assert.equal(ngo2Notifs.length, 1);
    assert.equal(ngo2Notifs[0]?.type, "next_ngo_offer_activated");

    // Advance past listing.safeUntil -> food_listing_expired created once
    currentNow = new Date("2026-12-20T18:05:00Z");
    await escalationSvc.runEscalationCycle();
    await escalationSvc.runEscalationCycle();

    const donorNotifs = (
      await reqJson("/notifications", { token: "tok-donor-1" })
    ).body.data as PublicNotification[];
    assert.equal(
      donorNotifs.filter((n) => n.type === "food_listing_expired").length,
      1
    );
  });

  it("11, 12, 13, 14, 15, 16, 17. supports pagination, unreadOnly, unread-count, mark-read, mark-all-read, cross-user isolation, and invalid ID checks", async () => {
    // Seed 3 notifications for donor1 at staggered timestamps
    for (let i = 1; i <= 3; i++) {
      currentNow = new Date(currentNow.getTime() + i * 1000);
      await notificationService.notifyListingExpired({
        donorId: donor1.id,
        listingId: new mongoose.Types.ObjectId().toString(),
        foodName: `Dish ${i}`,
      });
    }

    // 11. Pagination & newest-first order
    const page1 = await reqJson("/notifications?page=1&limit=2", {
      token: "tok-donor-1",
    });
    assert.equal(page1.status, 200);
    const items = page1.body.data as PublicNotification[];
    assert.equal(items.length, 2);
    assert.ok(items[0]!.message.includes("Dish 3"));
    assert.ok(items[1]!.message.includes("Dish 2"));
    assert.deepEqual(page1.body.meta, {
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    // 13. Unread count initially 3
    const count1 = await reqJson("/notifications/unread-count", {
      token: "tok-donor-1",
    });
    assert.equal(count1.status, 200);
    assert.equal(
      (count1.body.data as Record<string, unknown>).unreadCount,
      3
    );

    // 16 & 17. Cross-user read attempt and invalid notification ID rejected
    const crossRead = await reqJson(`/notifications/${items[0]!.id}/read`, {
      method: "PATCH",
      token: "tok-ngo-1",
    });
    assert.equal(crossRead.status, 404);

    const invalidId = await reqJson("/notifications/bad-id/read", {
      method: "PATCH",
      token: "tok-donor-1",
    });
    assert.equal(invalidId.status, 400);

    // 14. Mark one as read
    const markOne = await reqJson(`/notifications/${items[0]!.id}/read`, {
      method: "PATCH",
      token: "tok-donor-1",
    });
    assert.equal(markOne.status, 200);
    assert.notEqual(
      (markOne.body.data as PublicNotification).readAt,
      null
    );

    // 12. unreadOnly=true returns remaining 2
    const unreadRes = await reqJson("/notifications?unreadOnly=true", {
      token: "tok-donor-1",
    });
    assert.equal(unreadRes.status, 200);
    assert.equal((unreadRes.body.data as PublicNotification[]).length, 2);

    // 15. Mark all as read -> returns markedCount 2, unreadCount becomes 0
    const markAll = await reqJson("/notifications/read-all", {
      method: "PATCH",
      token: "tok-donor-1",
    });
    assert.equal(markAll.status, 200);
    assert.equal(
      (markAll.body.data as Record<string, unknown>).markedCount,
      2
    );

    const countAfter = await reqJson("/notifications/unread-count", {
      token: "tok-donor-1",
    });
    assert.equal(
      (countAfter.body.data as Record<string, unknown>).unreadCount,
      0
    );
  });

  it("logs failure and preserves primary workflow when notification persistence fails", async () => {
    const listing = await seedAvailableListing();
    await reqJson(`/listings/${listing.id}/match`, {
      method: "POST",
      token: "tok-donor-1",
    });
    const offer = Array.from(offerStore.values()).find(
      (o) => o.status === "pending"
    )!;

    notifRepo.setForceFailure(new Error("Simulated Mongo write failure"));
    const acceptRes = await reqJson(`/ngos/offers/${offer.id}/accept`, {
      method: "POST",
      token: "tok-ngo-1",
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(listingStore.get(listing.id)?.status, "reserved");
    assert.ok(
      notificationLogs.some((l) => l.includes("notification_delivery_failed"))
    );
  });
});
