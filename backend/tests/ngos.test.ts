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
import { NgoModel, toPublicNgoProfile } from "../src/modules/ngos/ngo.model.js";
import {
  hasCriticalIdentityChanges,
  stripInternalReviewFields,
  type CreateNgoPersistenceData,
  type NgoRepository,
} from "../src/modules/ngos/ngo.service.js";
import type {
  AdminNgoReviewProfile,
  PublicNgoProfile,
} from "../src/modules/ngos/ngo.types.js";
import type {
  AdminListNgosQuery,
  UpdateNgoProfileInput,
  VerifiedNgoDirectoryQuery,
} from "../src/modules/ngos/ngo.validation.js";
import type { UserRepository } from "../src/modules/users/user.service.js";
import type {
  NgoVerificationStatus,
  UpdateMyProfileInput,
  UserProfile,
} from "../src/modules/users/user.types.js";
import { ApiError } from "../src/utils/apiError.js";

function haversineDistanceKm(
  [lng1, lat1]: [number, number],
  [lng2, lat2]: [number, number]
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function createInMemoryUserRepo(): UserRepository & {
  seed(profile: UserProfile): void;
  getById(id: string): UserProfile | null;
  setNgoVerificationStatus(userId: string, status: NgoVerificationStatus): void;
  clear(): void;
} {
  const bySub = new Map<string, UserProfile>();
  const byId = new Map<string, UserProfile>();

  return {
    seed(profile) {
      const copy = { ...profile };
      bySub.set(profile.cognitoSub, copy);
      byId.set(profile.id, copy);
    },
    getById(id) {
      const found = byId.get(id);
      return found ? { ...found } : null;
    },
    setNgoVerificationStatus(userId, status) {
      const existing = byId.get(userId);
      if (!existing) throw new ApiError(404, "User not found", "USER_NOT_FOUND");
      const updated = { ...existing, ngoVerificationStatus: status, updatedAt: new Date() };
      byId.set(userId, updated);
      bySub.set(existing.cognitoSub, updated);
    },
    clear() {
      bySub.clear();
      byId.clear();
    },
    async upsertFromCognitoIdentity(identity) {
      const existing = bySub.get(identity.cognitoSub);
      if (existing) return { ...existing };
      const created: UserProfile = {
        id: new mongoose.Types.ObjectId().toString(),
        cognitoSub: identity.cognitoSub,
        email: identity.email,
        fullName: identity.fullName ?? "User",
        phoneNumber: null,
        role: "donor",
        accountStatus: "active",
        ngoVerificationStatus: "not_applicable",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      bySub.set(identity.cognitoSub, created);
      byId.set(created.id, created);
      return { ...created };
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

function createInMemoryNgoRepo(
  userRepo: ReturnType<typeof createInMemoryUserRepo>
): NgoRepository & {
  seed(profile: AdminNgoReviewProfile): void;
  getRawById(id: string): AdminNgoReviewProfile | null;
  clear(): void;
} {
  const store = new Map<string, AdminNgoReviewProfile>();
  let clockOffset = 0;

  return {
    seed(profile) {
      store.set(profile.id, { ...profile });
    },
    getRawById(id) {
      const found = store.get(id);
      return found ? { ...found } : null;
    },
    clear() {
      store.clear();
      clockOffset = 0;
    },
    async createWithUserSync(
      data: CreateNgoPersistenceData
    ): Promise<PublicNgoProfile> {
      for (const existing of store.values()) {
        if (existing.userId === data.userId) {
          throw new ApiError(
            409,
            "An NGO profile already exists for this user account.",
            "NGO_PROFILE_ALREADY_EXISTS"
          );
        }
      }

      const now = new Date(Date.now() + clockOffset++);
      const record: AdminNgoReviewProfile = {
        id: new mongoose.Types.ObjectId().toString(),
        userId: data.userId,
        organizationName: data.organizationName,
        registrationNumber: data.registrationNumber,
        description: data.description,
        contactPerson: data.contactPerson,
        contactPhone: data.contactPhone,
        contactEmail: data.contactEmail,
        addressLine: data.addressLine,
        city: data.city,
        district: data.district,
        state: data.state,
        postalCode: data.postalCode,
        location: {
          type: "Point",
          coordinates: [
            data.location.coordinates[0],
            data.location.coordinates[1],
          ],
        },
        acceptedFoodTypes: [...data.acceptedFoodTypes],
        maxMealCapacity: data.maxMealCapacity,
        operatingHours: data.operatingHours ? { ...data.operatingHours } : null,
        operatingDays: [...data.operatingDays],
        isCurrentlyAccepting: data.isCurrentlyAccepting,
        verificationStatus: "pending",
        verificationNotes: null,
        verifiedAt: null,
        verifiedBy: null,
        rejectedAt: null,
        createdAt: now,
        updatedAt: now,
      };

      store.set(record.id, record);
      userRepo.setNgoVerificationStatus(data.userId, "pending");
      return stripInternalReviewFields(record);
    },

    async findByUserId(userId) {
      for (const ngo of store.values()) {
        if (ngo.userId === userId) return { ...ngo };
      }
      return null;
    },

    async findById(ngoId) {
      const found = store.get(ngoId);
      return found ? { ...found } : null;
    },

    async updateOwnProfileWithUserSync({
      userId,
      updates,
      resetVerification,
    }: {
      userId: string;
      updates: UpdateNgoProfileInput;
      resetVerification: boolean;
    }) {
      const existing = Array.from(store.values()).find(
        (n) => n.userId === userId
      );
      if (!existing) return null;

      const updated: AdminNgoReviewProfile = {
        ...existing,
        ...(updates.organizationName !== undefined
          ? { organizationName: updates.organizationName }
          : {}),
        ...(updates.registrationNumber !== undefined
          ? { registrationNumber: updates.registrationNumber }
          : {}),
        ...(updates.description !== undefined
          ? { description: updates.description }
          : {}),
        ...(updates.contactPerson !== undefined
          ? { contactPerson: updates.contactPerson }
          : {}),
        ...(updates.contactPhone !== undefined
          ? { contactPhone: updates.contactPhone }
          : {}),
        ...(updates.contactEmail !== undefined
          ? { contactEmail: updates.contactEmail }
          : {}),
        ...(updates.addressLine !== undefined
          ? { addressLine: updates.addressLine }
          : {}),
        ...(updates.city !== undefined ? { city: updates.city } : {}),
        ...(updates.district !== undefined
          ? { district: updates.district }
          : {}),
        ...(updates.state !== undefined ? { state: updates.state } : {}),
        ...(updates.postalCode !== undefined
          ? { postalCode: updates.postalCode }
          : {}),
        ...(updates.location !== undefined
          ? { location: updates.location }
          : {}),
        ...(updates.acceptedFoodTypes !== undefined
          ? { acceptedFoodTypes: updates.acceptedFoodTypes }
          : {}),
        ...(updates.maxMealCapacity !== undefined
          ? { maxMealCapacity: updates.maxMealCapacity }
          : {}),
        ...(updates.operatingHours !== undefined
          ? { operatingHours: updates.operatingHours }
          : {}),
        ...(updates.operatingDays !== undefined
          ? { operatingDays: updates.operatingDays }
          : {}),
        ...(updates.isCurrentlyAccepting !== undefined
          ? { isCurrentlyAccepting: updates.isCurrentlyAccepting }
          : {}),
        ...(resetVerification
          ? {
              verificationStatus: "pending" as const,
              verifiedAt: null,
              verifiedBy: null,
            }
          : {}),
        updatedAt: new Date(),
      };

      store.set(existing.id, updated);
      if (resetVerification) {
        userRepo.setNgoVerificationStatus(userId, "pending");
      }
      return stripInternalReviewFields(updated);
    },

    async resubmitForVerificationWithUserSync(userId) {
      const existing = Array.from(store.values()).find(
        (n) => n.userId === userId
      );
      if (
        !existing ||
        (existing.verificationStatus !== "pending" &&
          existing.verificationStatus !== "rejected")
      ) {
        return null;
      }

      const updated: AdminNgoReviewProfile = {
        ...existing,
        verificationStatus: "pending",
        rejectedAt: null,
        verificationNotes: null,
        updatedAt: new Date(),
      };
      store.set(existing.id, updated);
      userRepo.setNgoVerificationStatus(userId, "pending");
      return stripInternalReviewFields(updated);
    },

    async findVerifiedDirectory(query: VerifiedNgoDirectoryQuery) {
      const filtered = Array.from(store.values()).filter((ngo) => {
        if (ngo.verificationStatus !== "verified") return false;
        if (
          query.city &&
          ngo.city.toLowerCase() !== query.city.toLowerCase()
        ) {
          return false;
        }
        if (
          query.district &&
          ngo.district.toLowerCase() !== query.district.toLowerCase()
        ) {
          return false;
        }
        if (
          query.foodType &&
          !ngo.acceptedFoodTypes.includes(query.foodType)
        ) {
          return false;
        }
        if (
          query.isCurrentlyAccepting !== undefined &&
          ngo.isCurrentlyAccepting !== query.isCurrentlyAccepting
        ) {
          return false;
        }
        return true;
      });

      let results: PublicNgoProfile[];
      if (query.longitude !== undefined && query.latitude !== undefined) {
        const center: [number, number] = [query.longitude, query.latitude];
        const maxKm = query.radiusKm ?? 25;
        results = filtered
          .map((ngo) => ({
            ngo,
            distanceKm: Number(
              haversineDistanceKm(center, ngo.location.coordinates).toFixed(2)
            ),
          }))
          .filter((entry) => entry.distanceKm <= maxKm)
          .sort((a, b) => a.distanceKm - b.distanceKm)
          .map(({ ngo, distanceKm }) => ({
            ...stripInternalReviewFields(ngo),
            distanceKm,
          }));
      } else {
        results = filtered
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map(stripInternalReviewFields);
      }

      const start = (query.page - 1) * query.limit;
      return {
        items: results.slice(start, start + query.limit),
        total: results.length,
      };
    },

    async findVerifiedById(ngoId) {
      const found = store.get(ngoId);
      if (!found || found.verificationStatus !== "verified") return null;
      return stripInternalReviewFields(found);
    },

    async findManyForAdmin(query: AdminListNgosQuery) {
      const filtered = Array.from(store.values())
        .filter((ngo) => ngo.verificationStatus === query.status)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      const start = (query.page - 1) * query.limit;
      return {
        items: filtered.slice(start, start + query.limit).map((i) => ({ ...i })),
        total: filtered.length,
      };
    },

    async approveWithUserSync({ ngoId, adminUserId }) {
      const existing = store.get(ngoId);
      if (!existing || existing.verificationStatus !== "pending") return null;

      const updated: AdminNgoReviewProfile = {
        ...existing,
        verificationStatus: "verified",
        verifiedAt: new Date(),
        verifiedBy: adminUserId,
        rejectedAt: null,
        verificationNotes: null,
        updatedAt: new Date(),
      };
      store.set(ngoId, updated);
      userRepo.setNgoVerificationStatus(existing.userId, "verified");
      return stripInternalReviewFields(updated);
    },

    async rejectWithUserSync({ ngoId, reason }) {
      const existing = store.get(ngoId);
      if (
        !existing ||
        (existing.verificationStatus !== "pending" &&
          existing.verificationStatus !== "verified")
      ) {
        return null;
      }

      const updated: AdminNgoReviewProfile = {
        ...existing,
        verificationStatus: "rejected",
        rejectedAt: new Date(),
        verificationNotes: reason,
        verifiedAt: null,
        verifiedBy: null,
        updatedAt: new Date(),
      };
      store.set(ngoId, updated);
      userRepo.setNgoVerificationStatus(existing.userId, "rejected");
      return stripInternalReviewFields(updated);
    },
  };
}

function createMockVerifier(): CognitoTokenVerifier {
  const tokens: Record<string, VerifiedCognitoIdentity> = {
    "ngo-1-token": {
      cognitoSub: "sub-ngo-1",
      email: "ngo1@example.org",
      fullName: "Meera Deshmukh",
      username: "ngo1",
      tokenUse: "access",
      scope: ["openid"],
    },
    "ngo-2-token": {
      cognitoSub: "sub-ngo-2",
      email: "ngo2@example.org",
      fullName: "Priya Nair",
      username: "ngo2",
      tokenUse: "access",
      scope: ["openid"],
    },
    "donor-token": {
      cognitoSub: "sub-donor-1",
      email: "donor@example.org",
      fullName: "Donor User",
      username: "donor1",
      tokenUse: "access",
      scope: ["openid"],
    },
    "volunteer-token": {
      cognitoSub: "sub-vol-1",
      email: "vol@example.org",
      fullName: "Volunteer User",
      username: "vol1",
      tokenUse: "access",
      scope: ["openid"],
    },
    "admin-token": {
      cognitoSub: "sub-admin-1",
      email: "admin@example.org",
      fullName: "Admin User",
      username: "admin1",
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
  if (!addr || typeof addr === "string") {
    throw new Error("Could not bind test port");
  }
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

function validNgoRegistrationPayload(overrides: Record<string, unknown> = {}) {
  return {
    organizationName: "Seva Ashram Trust",
    registrationNumber: "GJ/2020/80G/1142",
    description: "Community night shelter and warm meal distribution center.",
    contactPerson: "Meera Deshmukh",
    contactPhone: "+91 98250 11420",
    contactEmail: "Contact@SevaAshram.org",
    addressLine: "18 Palace Road, Near Kirti Stambh",
    city: "Vadodara",
    district: "Raopura",
    state: "Gujarat",
    postalCode: "390001",
    location: {
      type: "Point",
      coordinates: [73.2015, 22.3012],
    },
    acceptedFoodTypes: ["vegetarian", "vegan"],
    maxMealCapacity: 400,
    operatingHours: { open: "08:00", close: "22:00" },
    operatingDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
    isCurrentlyAccepting: true,
    ...overrides,
  };
}

describe("NgoModel schema & public serializer", () => {
  it("validates Indian PIN code, GeoJSON location, defaults verificationStatus to pending, and hides internal fields", () => {
    const doc = new NgoModel({
      userId: new mongoose.Types.ObjectId(),
      organizationName: "Seva Ashram Trust",
      contactPerson: "Meera Deshmukh",
      contactPhone: "+91 98250 11420",
      addressLine: "18 Palace Road",
      city: "Vadodara",
      district: "Raopura",
      state: "Gujarat",
      postalCode: "390001",
      location: { type: "Point", coordinates: [73.2015, 22.3012] },
      acceptedFoodTypes: ["vegetarian"],
      maxMealCapacity: 250,
      verificationNotes: "Internal secret note",
      verifiedBy: new mongoose.Types.ObjectId(),
    });

    assert.equal(doc.validateSync(), undefined);
    assert.equal(doc.verificationStatus, "pending");

    const publicView = toPublicNgoProfile(doc);
    assert.equal("verificationNotes" in publicView, false);
    assert.equal("verifiedBy" in publicView, false);
    assert.equal("rejectedAt" in publicView, false);
    assert.equal("userId" in publicView, false);

    const badPinDoc = new NgoModel({
      userId: new mongoose.Types.ObjectId(),
      organizationName: "Bad Pin Org",
      contactPerson: "Test",
      contactPhone: "+91 98250 11420",
      addressLine: "18 Palace Road",
      city: "Vadodara",
      district: "Raopura",
      state: "Gujarat",
      postalCode: "090001",
      location: { type: "Point", coordinates: [73.2015, 22.3012] },
      acceptedFoodTypes: ["vegetarian"],
      maxMealCapacity: 100,
    });
    assert.ok(badPinDoc.validateSync());
  });

  it("detects critical identity changes cleanly", () => {
    const base: AdminNgoReviewProfile = {
      id: "1",
      userId: "u1",
      organizationName: "Seva Ashram Trust",
      registrationNumber: "REG-1",
      description: "Desc",
      contactPerson: "Meera",
      contactPhone: "+91 98250 11420",
      contactEmail: null,
      addressLine: "18 Palace Road",
      city: "Vadodara",
      district: "Raopura",
      state: "Gujarat",
      postalCode: "390001",
      location: { type: "Point", coordinates: [73.2, 22.3] },
      acceptedFoodTypes: ["vegetarian"],
      maxMealCapacity: 300,
      operatingHours: null,
      operatingDays: [],
      isCurrentlyAccepting: true,
      verificationStatus: "verified",
      verificationNotes: null,
      verifiedAt: new Date(),
      verifiedBy: "admin1",
      rejectedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    assert.equal(
      hasCriticalIdentityChanges(base, {
        maxMealCapacity: 350,
        isCurrentlyAccepting: false,
      }),
      false
    );
    assert.equal(
      hasCriticalIdentityChanges(base, {
        organizationName: "Seva Ashram Foundation",
      }),
      true
    );
    assert.equal(
      hasCriticalIdentityChanges(base, {
        postalCode: "390002",
      }),
      true
    );
  });
});

describe("Module 4 APIs: NGO Registration, Profile Management, Directory & Admin Verification", () => {
  const userRepo = createInMemoryUserRepo();
  const ngoRepo = createInMemoryNgoRepo(userRepo);
  const verifier = createMockVerifier();

  const ngo1UserId = new mongoose.Types.ObjectId().toString();
  const ngo2UserId = new mongoose.Types.ObjectId().toString();
  const donorUserId = new mongoose.Types.ObjectId().toString();
  const volunteerUserId = new mongoose.Types.ObjectId().toString();
  const adminUserId = new mongoose.Types.ObjectId().toString();

  let baseUrl = "";
  let closeServer: () => Promise<void>;

  before(async () => {
    const app = createApp({
      authVerifier: verifier,
      userRepository: userRepo,
      ngoRepository: ngoRepo,
      checkDatabaseReady: () => true,
    });
    const started = await startServer(app);
    baseUrl = started.baseUrl;
    closeServer = started.close;
  });

  after(async () => {
    await closeServer();
  });

  beforeEach(() => {
    userRepo.clear();
    ngoRepo.clear();
    const now = new Date();

    userRepo.seed({
      id: ngo1UserId,
      cognitoSub: "sub-ngo-1",
      email: "ngo1@example.org",
      fullName: "Meera Deshmukh",
      phoneNumber: null,
      role: "ngo",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
    userRepo.seed({
      id: ngo2UserId,
      cognitoSub: "sub-ngo-2",
      email: "ngo2@example.org",
      fullName: "Priya Nair",
      phoneNumber: null,
      role: "ngo",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
    userRepo.seed({
      id: donorUserId,
      cognitoSub: "sub-donor-1",
      email: "donor@example.org",
      fullName: "Donor User",
      phoneNumber: null,
      role: "donor",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
    userRepo.seed({
      id: volunteerUserId,
      cognitoSub: "sub-vol-1",
      email: "vol@example.org",
      fullName: "Volunteer User",
      phoneNumber: null,
      role: "volunteer",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
    userRepo.seed({
      id: adminUserId,
      cognitoSub: "sub-admin-1",
      email: "admin@example.org",
      fullName: "Admin User",
      phoneNumber: null,
      role: "admin",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
  });

  describe("Registration (POST /api/v1/ngos/profile)", () => {
    it("registers a new NGO with pending status and synchronizes User.ngoVerificationStatus", async () => {
      const res = await fetch(`${baseUrl}/api/v1/ngos/profile`, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validNgoRegistrationPayload()),
      });

      assert.equal(res.status, 201);
      const body = (await res.json()) as { ngo: PublicNgoProfile };
      assert.equal(body.ngo.organizationName, "Seva Ashram Trust");
      assert.equal(body.ngo.contactEmail, "contact@sevaashram.org");
      assert.equal(body.ngo.verificationStatus, "pending");
      assert.equal("verificationNotes" in body.ngo, false);
      assert.equal("userId" in body.ngo, false);

      const syncedUser = userRepo.getById(ngo1UserId);
      assert.equal(syncedUser?.ngoVerificationStatus, "pending");
    });

    it("rejects duplicate registration, non-NGO roles, and unauthenticated requests", async () => {
      const unauthRes = await fetch(`${baseUrl}/api/v1/ngos/profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validNgoRegistrationPayload()),
      });
      assert.equal(unauthRes.status, 401);

      for (const token of ["donor-token", "volunteer-token", "admin-token"]) {
        const roleRes = await fetch(`${baseUrl}/api/v1/ngos/profile`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(validNgoRegistrationPayload()),
        });
        assert.equal(roleRes.status, 403);
      }

      const first = await fetch(`${baseUrl}/api/v1/ngos/profile`, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validNgoRegistrationPayload()),
      });
      assert.equal(first.status, 201);

      const dup = await fetch(`${baseUrl}/api/v1/ngos/profile`, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validNgoRegistrationPayload()),
      });
      assert.equal(dup.status, 409);
      const dupBody = (await dup.json()) as { error: { code: string } };
      assert.equal(dupBody.error.code, "NGO_PROFILE_ALREADY_EXISTS");
    });

    it("rejects invalid PIN codes, invalid coordinates, invalid capacity, missing fields, and client-supplied userId/verificationStatus", async () => {
      const invalidCases = [
        { organizationName: "Only Name" }, // Missing required fields
        validNgoRegistrationPayload({ postalCode: "012345" }),
        validNgoRegistrationPayload({ postalCode: "39001" }),
        validNgoRegistrationPayload({
          location: { type: "Point", coordinates: [185, 22.3] },
        }),
        validNgoRegistrationPayload({
          location: { type: "Point", coordinates: [73.2, -91] },
        }),
        validNgoRegistrationPayload({ maxMealCapacity: 0 }),
        validNgoRegistrationPayload({ maxMealCapacity: 12.5 }),
        validNgoRegistrationPayload({ userId: ngo2UserId }),
        validNgoRegistrationPayload({ verificationStatus: "verified" }),
        validNgoRegistrationPayload({ verificationNotes: "Self approved" }),
      ];

      for (const payload of invalidCases) {
        const res = await fetch(`${baseUrl}/api/v1/ngos/profile`, {
          method: "POST",
          headers: {
            Authorization: "Bearer ngo-1-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        assert.equal(res.status, 400);
      }
    });
  });

  describe("Profile management (GET/PATCH /profile/me & POST /profile/submit)", () => {
    it("returns 404 NGO_PROFILE_NOT_FOUND when unregistered, and returns own profile when registered", async () => {
      const missingRes = await fetch(`${baseUrl}/api/v1/ngos/profile/me`, {
        headers: { Authorization: "Bearer ngo-1-token" },
      });
      assert.equal(missingRes.status, 404);
      assert.equal(
        ((await missingRes.json()) as { error: { code: string } }).error.code,
        "NGO_PROFILE_NOT_FOUND"
      );

      await fetch(`${baseUrl}/api/v1/ngos/profile`, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validNgoRegistrationPayload()),
      });

      const ownRes = await fetch(`${baseUrl}/api/v1/ngos/profile/me`, {
        headers: { Authorization: "Bearer ngo-1-token" },
      });
      assert.equal(ownRes.status, 200);

      // NGO 2 has no profile and cannot see NGO 1's profile via /profile/me
      const ngo2Res = await fetch(`${baseUrl}/api/v1/ngos/profile/me`, {
        headers: { Authorization: "Bearer ngo-2-token" },
      });
      assert.equal(ngo2Res.status, 404);
    });

    it("rejects protected field updates on PATCH /profile/me", async () => {
      await fetch(`${baseUrl}/api/v1/ngos/profile`, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validNgoRegistrationPayload()),
      });

      const forbiddenUpdates = [
        { userId: ngo2UserId },
        { verificationStatus: "verified" },
        { verificationNotes: "Trusted" },
        { verifiedAt: new Date().toISOString() },
        { verifiedBy: adminUserId },
        { rejectedAt: null },
        { createdAt: new Date().toISOString() },
        { updatedAt: new Date().toISOString() },
        {},
      ];

      for (const payload of forbiddenUpdates) {
        const res = await fetch(`${baseUrl}/api/v1/ngos/profile/me`, {
          method: "PATCH",
          headers: {
            Authorization: "Bearer ngo-1-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        assert.equal(res.status, 400);
      }
    });

    it("preserves verified status on operational updates, resets to pending on critical identity edits, and handles resubmission", async () => {
      const regRes = await fetch(`${baseUrl}/api/v1/ngos/profile`, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validNgoRegistrationPayload()),
      });
      const { ngo: created } = (await regRes.json()) as {
        ngo: PublicNgoProfile;
      };

      // Admin approves NGO 1
      const approveRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${created.id}/approve`,
        {
          method: "POST",
          headers: { Authorization: "Bearer admin-token" },
        }
      );
      assert.equal(approveRes.status, 200);
      assert.equal(userRepo.getById(ngo1UserId)?.ngoVerificationStatus, "verified");

      // Verified NGO cannot unnecessarily resubmit
      const unnecessarySubmit = await fetch(
        `${baseUrl}/api/v1/ngos/profile/submit`,
        {
          method: "POST",
          headers: { Authorization: "Bearer ngo-1-token" },
        }
      );
      assert.equal(unnecessarySubmit.status, 409);

      // Non-critical update keeps verified status
      const nonCritRes = await fetch(`${baseUrl}/api/v1/ngos/profile/me`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          maxMealCapacity: 500,
          isCurrentlyAccepting: false,
        }),
      });
      assert.equal(nonCritRes.status, 200);
      const nonCritBody = (await nonCritRes.json()) as { ngo: PublicNgoProfile };
      assert.equal(nonCritBody.ngo.verificationStatus, "verified");
      assert.equal(nonCritBody.ngo.maxMealCapacity, 500);

      // Critical identity change resets to pending and syncs User
      const critRes = await fetch(`${baseUrl}/api/v1/ngos/profile/me`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          organizationName: "Seva Ashram Renamed Trust",
        }),
      });
      assert.equal(critRes.status, 200);
      const critBody = (await critRes.json()) as { ngo: PublicNgoProfile };
      assert.equal(critBody.ngo.verificationStatus, "pending");
      assert.equal(critBody.ngo.verifiedAt, null);
      assert.equal(userRepo.getById(ngo1UserId)?.ngoVerificationStatus, "pending");

      // Admin rejects NGO 1
      const rejectRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${created.id}/reject`,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer admin-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reason: "Updated registration certificate number is required.",
          }),
        }
      );
      assert.equal(rejectRes.status, 200);
      assert.equal(userRepo.getById(ngo1UserId)?.ngoVerificationStatus, "rejected");

      // NGO updates registrationNumber and resubmits
      await fetch(`${baseUrl}/api/v1/ngos/profile/me`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ registrationNumber: "GJ/2025/80G/9910" }),
      });

      const resubmitRes = await fetch(
        `${baseUrl}/api/v1/ngos/profile/submit`,
        {
          method: "POST",
          headers: { Authorization: "Bearer ngo-1-token" },
        }
      );
      assert.equal(resubmitRes.status, 200);
      const resubmitBody = (await resubmitRes.json()) as {
        ngo: PublicNgoProfile;
      };
      assert.equal(resubmitBody.ngo.verificationStatus, "pending");
      assert.equal(userRepo.getById(ngo1UserId)?.ngoVerificationStatus, "pending");
      assert.equal(ngoRepo.getRawById(created.id)?.rejectedAt, null);
      assert.equal(ngoRepo.getRawById(created.id)?.verificationNotes, null);
    });
  });

  describe("Verified NGO Directory (GET /api/v1/ngos/verified & GET /api/v1/ngos/:id)", () => {
    it("filters only verified NGOs by city, district, foodType, availability, pagination, and proximity", async () => {
      const now = new Date();
      const verifiedNearId = new mongoose.Types.ObjectId().toString();
      const verifiedFarId = new mongoose.Types.ObjectId().toString();
      const pendingId = new mongoose.Types.ObjectId().toString();
      const rejectedId = new mongoose.Types.ObjectId().toString();

      ngoRepo.seed({
        id: verifiedNearId,
        userId: new mongoose.Types.ObjectId().toString(),
        organizationName: "Seva Ashram Trust",
        registrationNumber: "REG-1",
        description: null,
        contactPerson: "Meera",
        contactPhone: "+91 98250 11420",
        contactEmail: null,
        addressLine: "18 Palace Road",
        city: "Vadodara",
        district: "Raopura",
        state: "Gujarat",
        postalCode: "390001",
        location: { type: "Point", coordinates: [73.2015, 22.3012] },
        acceptedFoodTypes: ["vegetarian", "vegan"],
        maxMealCapacity: 400,
        operatingHours: null,
        operatingDays: [],
        isCurrentlyAccepting: true,
        verificationStatus: "verified",
        verificationNotes: "Internal approved note",
        verifiedAt: now,
        verifiedBy: adminUserId,
        rejectedAt: null,
        createdAt: new Date(now.getTime() - 1000),
        updatedAt: now,
      });

      ngoRepo.seed({
        id: verifiedFarId,
        userId: new mongoose.Types.ObjectId().toString(),
        organizationName: "Ahmedabad Shelter Network",
        registrationNumber: "REG-2",
        description: null,
        contactPerson: "Karan",
        contactPhone: "+91 98250 22222",
        contactEmail: null,
        addressLine: "CG Road",
        city: "Ahmedabad",
        district: "Navrangpura",
        state: "Gujarat",
        postalCode: "380009",
        location: { type: "Point", coordinates: [72.5714, 23.0225] },
        acceptedFoodTypes: ["vegetarian", "non_vegetarian"],
        maxMealCapacity: 600,
        operatingHours: null,
        operatingDays: [],
        isCurrentlyAccepting: false,
        verificationStatus: "verified",
        verificationNotes: null,
        verifiedAt: now,
        verifiedBy: adminUserId,
        rejectedAt: null,
        createdAt: now,
        updatedAt: now,
      });

      ngoRepo.seed({
        id: pendingId,
        userId: ngo1UserId,
        organizationName: "Pending Shelter",
        registrationNumber: null,
        description: null,
        contactPerson: "Pending",
        contactPhone: "+91 98250 33333",
        contactEmail: null,
        addressLine: "Road 1",
        city: "Vadodara",
        district: "Alkapuri",
        state: "Gujarat",
        postalCode: "390007",
        location: { type: "Point", coordinates: [73.17, 22.31] },
        acceptedFoodTypes: ["vegetarian"],
        maxMealCapacity: 150,
        operatingHours: null,
        operatingDays: [],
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
        id: rejectedId,
        userId: ngo2UserId,
        organizationName: "Rejected Kitchen",
        registrationNumber: null,
        description: null,
        contactPerson: "Rejected",
        contactPhone: "+91 98250 44444",
        contactEmail: null,
        addressLine: "Road 2",
        city: "Vadodara",
        district: "Fatehgunj",
        state: "Gujarat",
        postalCode: "390002",
        location: { type: "Point", coordinates: [73.18, 22.32] },
        acceptedFoodTypes: ["vegetarian"],
        maxMealCapacity: 100,
        operatingHours: null,
        operatingDays: [],
        isCurrentlyAccepting: true,
        verificationStatus: "rejected",
        verificationNotes: "Secret rejection reason",
        verifiedAt: null,
        verifiedBy: null,
        rejectedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      // Base verified list excludes pending & rejected and strips internal fields
      const allRes = await fetch(`${baseUrl}/api/v1/ngos/verified?page=1&limit=1`, {
        headers: { Authorization: "Bearer donor-token" },
      });
      assert.equal(allRes.status, 200);
      const allBody = (await allRes.json()) as {
        ngos: PublicNgoProfile[];
        pagination: { total: number; totalPages: number };
      };
      assert.equal(allBody.pagination.total, 2);
      assert.equal(allBody.pagination.totalPages, 2);
      assert.equal("verificationNotes" in allBody.ngos[0], false);
      assert.equal("verifiedBy" in allBody.ngos[0], false);

      // City, district, foodType, and availability filters
      const filteredRes = await fetch(
        `${baseUrl}/api/v1/ngos/verified?city=vadodara&district=raopura&foodType=vegan&isCurrentlyAccepting=true`,
        { headers: { Authorization: "Bearer donor-token" } }
      );
      const filteredBody = (await filteredRes.json()) as {
        ngos: PublicNgoProfile[];
      };
      assert.equal(filteredBody.ngos.length, 1);
      assert.equal(filteredBody.ngos[0].id, verifiedNearId);

      // Proximity search inside 10 km around Vadodara
      const nearRes = await fetch(
        `${baseUrl}/api/v1/ngos/verified?longitude=73.1812&latitude=22.3072&radiusKm=10`,
        { headers: { Authorization: "Bearer donor-token" } }
      );
      assert.equal(nearRes.status, 200);
      const nearBody = (await nearRes.json()) as { ngos: PublicNgoProfile[] };
      assert.equal(nearBody.ngos.length, 1);
      assert.equal(nearBody.ngos[0].id, verifiedNearId);
      assert.equal(typeof nearBody.ngos[0].distanceKm, "number");

      // Invalid proximity query parameters
      const badProx1 = await fetch(
        `${baseUrl}/api/v1/ngos/verified?longitude=73.18`,
        { headers: { Authorization: "Bearer donor-token" } }
      );
      assert.equal(badProx1.status, 400);

      const badProx2 = await fetch(
        `${baseUrl}/api/v1/ngos/verified?longitude=73.18&latitude=22.3&radiusKm=500`,
        { headers: { Authorization: "Bearer donor-token" } }
      );
      assert.equal(badProx2.status, 400);

      // Verified detail endpoint succeeds for verified, returns 404 for pending & rejected
      const verifiedDetail = await fetch(
        `${baseUrl}/api/v1/ngos/${verifiedNearId}`,
        { headers: { Authorization: "Bearer donor-token" } }
      );
      assert.equal(verifiedDetail.status, 200);

      for (const hiddenId of [pendingId, rejectedId]) {
        const hiddenRes = await fetch(`${baseUrl}/api/v1/ngos/${hiddenId}`, {
          headers: { Authorization: "Bearer donor-token" },
        });
        assert.equal(hiddenRes.status, 404);
      }
    });
  });

  describe("Admin verification (/api/v1/admin/ngos)", () => {
    it("blocks non-admins, validates IDs/reasons, handles concurrent/conflicting transitions, and never leaks verificationNotes in public responses", async () => {
      // Non-admin checks
      for (const token of ["donor-token", "ngo-1-token", "volunteer-token"]) {
        const res = await fetch(`${baseUrl}/api/v1/admin/ngos`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        assert.equal(res.status, 403);
      }

      // Register NGO 1
      const regRes = await fetch(`${baseUrl}/api/v1/ngos/profile`, {
        method: "POST",
        headers: {
          Authorization: "Bearer ngo-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validNgoRegistrationPayload()),
      });
      const { ngo } = (await regRes.json()) as { ngo: PublicNgoProfile };

      // Admin lists pending NGOs
      const listRes = await fetch(`${baseUrl}/api/v1/admin/ngos`, {
        headers: { Authorization: "Bearer admin-token" },
      });
      assert.equal(listRes.status, 200);
      const listBody = (await listRes.json()) as {
        ngos: AdminNgoReviewProfile[];
      };
      assert.equal(listBody.ngos.length, 1);
      assert.equal(listBody.ngos[0].id, ngo.id);

      // Admin views NGO verification details
      const detailRes = await fetch(`${baseUrl}/api/v1/admin/ngos/${ngo.id}`, {
        headers: { Authorization: "Bearer admin-token" },
      });
      assert.equal(detailRes.status, 200);

      // Invalid NGO ID format -> 400
      const badIdRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/not-an-objectid`,
        { headers: { Authorization: "Bearer admin-token" } }
      );
      assert.equal(badIdRes.status, 400);

      // Rejection with short/missing reason -> 400
      const badReasonRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${ngo.id}/reject`,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer admin-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reason: "Short" }),
        }
      );
      assert.equal(badReasonRes.status, 400);

      // NGO cannot approve itself (403)
      const selfApproveRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${ngo.id}/approve`,
        {
          method: "POST",
          headers: { Authorization: "Bearer ngo-1-token" },
        }
      );
      assert.equal(selfApproveRes.status, 403);

      // Admin approves NGO
      const approveRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${ngo.id}/approve`,
        {
          method: "POST",
          headers: { Authorization: "Bearer admin-token" },
        }
      );
      assert.equal(approveRes.status, 200);
      const approveBody = (await approveRes.json()) as {
        ngo: PublicNgoProfile;
      };
      assert.equal(approveBody.ngo.verificationStatus, "verified");
      assert.equal("verifiedBy" in approveBody.ngo, false);
      assert.equal("verificationNotes" in approveBody.ngo, false);

      // Double approval fails with 409 conflict
      const doubleApproveRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${ngo.id}/approve`,
        {
          method: "POST",
          headers: { Authorization: "Bearer admin-token" },
        }
      );
      assert.equal(doubleApproveRes.status, 409);

      // Admin rejects verified NGO; response omits verificationNotes, admin detail shows it
      const rejectRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${ngo.id}/reject`,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer admin-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reason: "Cold storage documentation expired and needs renewal.",
          }),
        }
      );
      assert.equal(rejectRes.status, 200);
      const rejectBody = (await rejectRes.json()) as { ngo: PublicNgoProfile };
      assert.equal(rejectBody.ngo.verificationStatus, "rejected");
      assert.equal("verificationNotes" in rejectBody.ngo, false);

      // Public own profile also does NOT expose verificationNotes
      const publicOwnRes = await fetch(`${baseUrl}/api/v1/ngos/profile/me`, {
        headers: { Authorization: "Bearer ngo-1-token" },
      });
      const publicOwnBody = (await publicOwnRes.json()) as {
        ngo: PublicNgoProfile;
      };
      assert.equal("verificationNotes" in publicOwnBody.ngo, false);

      // Admin detail DOES include verificationNotes
      const adminDetailAfterReject = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${ngo.id}`,
        { headers: { Authorization: "Bearer admin-token" } }
      );
      const adminDetailBody = (await adminDetailAfterReject.json()) as {
        ngo: AdminNgoReviewProfile;
      };
      assert.equal(
        adminDetailBody.ngo.verificationNotes,
        "Cold storage documentation expired and needs renewal."
      );

      // Double rejection or approving rejected NGO without resubmission -> 409
      const doubleRejectRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${ngo.id}/reject`,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer admin-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reason: "Duplicate rejection attempt for testing.",
          }),
        }
      );
      assert.equal(doubleRejectRes.status, 409);

      const approveRejectedRes = await fetch(
        `${baseUrl}/api/v1/admin/ngos/${ngo.id}/approve`,
        {
          method: "POST",
          headers: { Authorization: "Bearer admin-token" },
        }
      );
      assert.equal(approveRejectedRes.status, 409);
    });
  });
});
