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
import { FoodListingModel } from "../src/modules/listings/listing.model.js";
import type {
  CreateListingPersistenceData,
  ListingRepository,
  UpdateListingPersistenceData,
} from "../src/modules/listings/listing.service.js";
import type {
  FoodListing,
  ListingStatus,
} from "../src/modules/listings/listing.types.js";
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

function createInMemoryUserRepo(): UserRepository & {
  seed(profile: UserProfile): void;
  clear(): void;
} {
  const store = new Map<string, UserProfile>();
  return {
    seed(profile) {
      store.set(profile.cognitoSub, { ...profile });
    },
    clear() {
      store.clear();
    },
    async upsertFromCognitoIdentity(identity) {
      const existing = store.get(identity.cognitoSub);
      if (existing) return { ...existing };
      const created: UserProfile = {
        id: new mongoose.Types.ObjectId().toString(),
        cognitoSub: identity.cognitoSub,
        email: identity.email,
        fullName: identity.fullName ?? "Donor User",
        phoneNumber: null,
        role: "donor",
        accountStatus: "active",
        ngoVerificationStatus: "not_applicable",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      store.set(identity.cognitoSub, created);
      return { ...created };
    },
    async findByCognitoSub(cognitoSub) {
      const found = store.get(cognitoSub);
      return found ? { ...found } : null;
    },
    async updateProfileBySub(cognitoSub: string, updates: UpdateMyProfileInput) {
      const found = store.get(cognitoSub);
      if (!found) return null;
      const updated = { ...found, ...updates, updatedAt: new Date() };
      store.set(cognitoSub, updated);
      return { ...updated };
    },
  };
}

function createInMemoryListingRepo(): ListingRepository & {
  seed(listing: FoodListing): void;
  clear(): void;
  countAll(): number;
} {
  const store = new Map<string, FoodListing>();
  let clockOffset = 0;

  return {
    seed(listing) {
      store.set(listing.id, { ...listing });
    },
    clear() {
      store.clear();
      clockOffset = 0;
    },
    countAll() {
      return store.size;
    },
    async create(data: CreateListingPersistenceData): Promise<FoodListing> {
      const now = new Date(Date.now() + clockOffset++);
      const created: FoodListing = {
        id: new mongoose.Types.ObjectId().toString(),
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
        location: {
          type: "Point",
          coordinates: [
            data.location.coordinates[0],
            data.location.coordinates[1],
          ],
        },
        images: data.images.map((img) => ({ ...img })),
        status: "available",
        createdAt: now,
        updatedAt: now,
      };
      store.set(created.id, created);
      return { ...created };
    },
    async findManyByDonor({ donorId, status, page, limit }) {
      const matching = Array.from(store.values())
        .filter(
          (item) =>
            item.donorId === donorId &&
            (status === undefined || item.status === status)
        )
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      const start = (page - 1) * limit;
      return {
        items: matching.slice(start, start + limit).map((i) => ({ ...i })),
        total: matching.length,
      };
    },
    async findByIdAndDonor({ listingId, donorId }) {
      const found = store.get(listingId);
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
      const found = store.get(listingId);
      if (!found || found.donorId !== donorId) return null;
      if (
        found.status === "cancelled" ||
        found.status === "collected" ||
        found.status === "expired"
      ) {
        return null;
      }

      const updated: FoodListing = {
        ...found,
        ...(updates.foodName !== undefined
          ? { foodName: updates.foodName }
          : {}),
        ...(updates.description !== undefined
          ? { description: updates.description }
          : {}),
        ...(updates.category !== undefined
          ? { category: updates.category }
          : {}),
        ...(updates.quantity !== undefined
          ? { quantity: updates.quantity }
          : {}),
        ...(updates.quantityUnit !== undefined
          ? { quantityUnit: updates.quantityUnit }
          : {}),
        ...(updates.foodType !== undefined
          ? { foodType: updates.foodType }
          : {}),
        ...(updates.preparedAt !== undefined
          ? { preparedAt: updates.preparedAt }
          : {}),
        ...(updates.safeUntil !== undefined
          ? { safeUntil: updates.safeUntil }
          : {}),
        ...(updates.pickupAddress !== undefined
          ? { pickupAddress: updates.pickupAddress }
          : {}),
        ...(updates.location !== undefined
          ? { location: updates.location }
          : {}),
        ...(updates.images !== undefined ? { images: updates.images } : {}),
        updatedAt: new Date(),
      };
      store.set(listingId, updated);
      return { ...updated };
    },
    async cancelByIdAndDonor({ listingId, donorId }) {
      const found = store.get(listingId);
      if (!found || found.donorId !== donorId) return null;
      if (found.status !== "available" && found.status !== "reserved") {
        return null;
      }
      const updated: FoodListing = {
        ...found,
        status: "cancelled",
        updatedAt: new Date(),
      };
      store.set(listingId, updated);
      return { ...updated };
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
    "ngo-token": {
      cognitoSub: "sub-ngo-1",
      email: "ngo@example.org",
      fullName: "NGO User",
      username: "ngo1",
      tokenUse: "access",
      scope: ["openid"],
    },
  };

  return {
    async verifyAccessToken(token: string): Promise<VerifiedCognitoIdentity> {
      const found = tokens[token];
      if (!found) {
        throw new ApiError(401, "Invalid token", "AUTH_INVALID_TOKEN");
      }
      return found;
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
      return `https://${bucket}.s3.ap-south-1.amazonaws.com/${key}?X-Amz-Expires=${expiresIn}&contentType=${encodeURIComponent(contentType)}`;
    },
    async signGetObject({ bucket, key, expiresIn }) {
      return `https://${bucket}.s3.ap-south-1.amazonaws.com/${key}?X-Amz-Expires=${expiresIn}&op=get`;
    },
  };

  return {
    adapter,
    putFakeObject(
      key: string,
      contentType = "image/jpeg",
      contentLength = 102400
    ) {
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

function futureIso(minutesFromNow: number): string {
  return new Date(Date.now() + minutesFromNow * 60_000).toISOString();
}

function pastIso(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

describe("FoodListing Mongoose schema validation", () => {
  it("validates GeoJSON Point coordinates and safeUntil > preparedAt", () => {
    const valid = new FoodListingModel({
      donorId: new mongoose.Types.ObjectId(),
      foodName: "Saffron Vegetable Biryani",
      category: "rice",
      quantity: 40,
      quantityUnit: "plates",
      foodType: "vegetarian",
      preparedAt: new Date(Date.now() - 30 * 60_000),
      safeUntil: new Date(Date.now() + 120 * 60_000),
      pickupAddress: "R.C. Dutt Road, Alkapuri, Vadodara",
      location: { type: "Point", coordinates: [73.1812, 22.3072] },
    });
    assert.equal(valid.validateSync(), undefined);

    const badCoords = new FoodListingModel({
      donorId: new mongoose.Types.ObjectId(),
      foodName: "Bad Coords",
      category: "rice",
      quantity: 10,
      quantityUnit: "plates",
      preparedAt: new Date(Date.now() - 30 * 60_000),
      safeUntil: new Date(Date.now() + 120 * 60_000),
      pickupAddress: "Some street 123",
      location: { type: "Point", coordinates: [195, 22.3] },
    });
    assert.ok(badCoords.validateSync());
  });
});

describe("S3 storage service configuration & verification", () => {
  it("throws 503 S3_SERVICE_UNAVAILABLE when S3 env config is missing", async () => {
    const s3 = createS3ObjectStorageService({
      region: undefined,
      bucketName: undefined,
      isConfigured: false,
    });

    await assert.rejects(
      () =>
        s3.createPresignedUploadUrl({
          cognitoSub: "sub-donor-1",
          request: {
            fileName: "tray.jpg",
            contentType: "image/jpeg",
            size: 1024,
          },
        }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.statusCode === 503 &&
        err.code === "S3_SERVICE_UNAVAILABLE"
    );
  });

  it("rejects HeadObject responses with disallowed MIME type or oversized file", async () => {
    const fakeSdk = createMockS3Adapter();
    const s3 = createS3ObjectStorageService(
      {
        region: "ap-south-1",
        bucketName: "foodrescue-private-media",
        isConfigured: true,
      },
      fakeSdk.adapter
    );

    const svgKey = "users/sub-donor-1/food-listings/test-image.jpg";
    fakeSdk.putFakeObject(svgKey, "image/svg+xml", 2048);

    await assert.rejects(
      () =>
        s3.verifyDonorImageObject({
          cognitoSub: "sub-donor-1",
          objectKey: svgKey,
        }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.statusCode === 400 &&
        err.code === "INVALID_S3_OBJECT_TYPE"
    );

    const oversizedKey = "users/sub-donor-1/food-listings/big-image.jpg";
    fakeSdk.putFakeObject(oversizedKey, "image/jpeg", 6 * 1024 * 1024);

    await assert.rejects(
      () =>
        s3.verifyDonorImageObject({
          cognitoSub: "sub-donor-1",
          objectKey: oversizedKey,
        }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.statusCode === 400 &&
        err.code === "INVALID_S3_OBJECT_SIZE"
    );
  });
});

describe("Module 3 HTTP APIs: /api/v1/uploads & /api/v1/listings", () => {
  const userRepo = createInMemoryUserRepo();
  const listingRepo = createInMemoryListingRepo();
  const verifier = createMockVerifier();
  const fakeSdk = createMockS3Adapter();
  const storageService = createS3ObjectStorageService(
    {
      region: "ap-south-1",
      bucketName: "foodrescue-private-media",
      isConfigured: true,
    },
    fakeSdk.adapter
  );

  const donor1Id = new mongoose.Types.ObjectId().toString();
  const donor2Id = new mongoose.Types.ObjectId().toString();
  const ngoId = new mongoose.Types.ObjectId().toString();

  let baseUrl = "";
  let closeServer: () => Promise<void>;

  before(async () => {
    const app = createApp({
      authVerifier: verifier,
      userRepository: userRepo,
      listingRepository: listingRepo,
      storageService,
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
    listingRepo.clear();
    fakeSdk.clear();

    const now = new Date();
    userRepo.seed({
      id: donor1Id,
      cognitoSub: "sub-donor-1",
      email: "donor1@example.org",
      fullName: "Donor One",
      phoneNumber: null,
      role: "donor",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
    userRepo.seed({
      id: donor2Id,
      cognitoSub: "sub-donor-2",
      email: "donor2@example.org",
      fullName: "Donor Two",
      phoneNumber: null,
      role: "donor",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
    userRepo.seed({
      id: ngoId,
      cognitoSub: "sub-ngo-1",
      email: "ngo@example.org",
      fullName: "NGO User",
      phoneNumber: null,
      role: "ngo",
      accountStatus: "active",
      ngoVerificationStatus: "verified",
      createdAt: now,
      updatedAt: now,
    });
  });

  it("enforces donor-only authorization on upload and listing routes", async () => {
    const uploadRes = await fetch(`${baseUrl}/api/v1/uploads/presigned-url`, {
      method: "POST",
      headers: {
        Authorization: "Bearer ngo-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fileName: "food.jpg",
        contentType: "image/jpeg",
        size: 1024,
      }),
    });
    assert.equal(uploadRes.status, 403);

    const listingRes = await fetch(`${baseUrl}/api/v1/listings/mine`, {
      headers: { Authorization: "Bearer ngo-token" },
    });
    assert.equal(listingRes.status, 403);

    const unauthRes = await fetch(`${baseUrl}/api/v1/listings/mine`);
    assert.equal(unauthRes.status, 401);
  });

  it("generates presigned PUT URL with scoped objectKey and rejects invalid MIME types and sizes", async () => {
    const validRes = await fetch(`${baseUrl}/api/v1/uploads/presigned-url`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fileName: "Biryani Tray.jpg",
        contentType: "image/jpeg",
        size: 1024000,
      }),
    });
    assert.equal(validRes.status, 200);
    const validBody = (await validRes.json()) as {
      uploadUrl: string;
      objectKey: string;
      expiresIn: number;
      method: string;
    };
    assert.equal(validBody.method, "PUT");
    assert.equal(validBody.expiresIn, 300);
    assert.ok(
      validBody.objectKey.startsWith("users/sub-donor-1/food-listings/")
    );
    assert.equal(validBody.uploadUrl.includes("AWS_SECRET"), false);

    const invalidMimeCases = [
      { fileName: "bad.svg", contentType: "image/svg+xml", size: 1000 },
      { fileName: "bad.html", contentType: "text/html", size: 1000 },
      { fileName: "mismatch.png", contentType: "image/jpeg", size: 1000 },
      {
        fileName: "toolarge.jpg",
        contentType: "image/jpeg",
        size: 5 * 1024 * 1024 + 1,
      },
      { fileName: "empty.jpg", contentType: "image/jpeg", size: 0 },
    ];

    for (const payload of invalidMimeCases) {
      const res = await fetch(`${baseUrl}/api/v1/uploads/presigned-url`, {
        method: "POST",
        headers: {
          Authorization: "Bearer donor-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400);
    }
  });

  it("rejects missing required fields, invalid coordinates, invalid safeUntil, and client-supplied donorId/status", async () => {
    const invalidPayloads = [
      // Missing required fields
      { foodName: "Only Name" },
      // Invalid longitude (> 180)
      {
        foodName: "Veg Biryani",
        category: "rice",
        quantity: 20,
        quantityUnit: "plates",
        preparedAt: pastIso(20),
        safeUntil: futureIso(120),
        pickupAddress: "Alkapuri Main Road, Vadodara",
        location: { type: "Point", coordinates: [181, 22.3] },
      },
      // Invalid latitude (< -90)
      {
        foodName: "Veg Biryani",
        category: "rice",
        quantity: 20,
        quantityUnit: "plates",
        preparedAt: pastIso(20),
        safeUntil: futureIso(120),
        pickupAddress: "Alkapuri Main Road, Vadodara",
        location: { type: "Point", coordinates: [73.1, -95] },
      },
      // safeUntil earlier than preparedAt
      {
        foodName: "Veg Biryani",
        category: "rice",
        quantity: 20,
        quantityUnit: "plates",
        preparedAt: futureIso(120),
        safeUntil: futureIso(60),
        pickupAddress: "Alkapuri Main Road, Vadodara",
        location: { type: "Point", coordinates: [73.18, 22.3] },
      },
      // safeUntil already in the past
      {
        foodName: "Veg Biryani",
        category: "rice",
        quantity: 20,
        quantityUnit: "plates",
        preparedAt: pastIso(120),
        safeUntil: pastIso(10),
        pickupAddress: "Alkapuri Main Road, Vadodara",
        location: { type: "Point", coordinates: [73.18, 22.3] },
      },
      // Client-supplied donorId or status
      {
        foodName: "Veg Biryani",
        category: "rice",
        quantity: 20,
        quantityUnit: "plates",
        preparedAt: pastIso(20),
        safeUntil: futureIso(120),
        pickupAddress: "Alkapuri Main Road, Vadodara",
        location: { type: "Point", coordinates: [73.18, 22.3] },
        donorId: donor2Id,
      },
      {
        foodName: "Veg Biryani",
        category: "rice",
        quantity: 20,
        quantityUnit: "plates",
        preparedAt: pastIso(20),
        safeUntil: futureIso(120),
        pickupAddress: "Alkapuri Main Road, Vadodara",
        location: { type: "Point", coordinates: [73.18, 22.3] },
        status: "collected",
      },
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${baseUrl}/api/v1/listings`, {
        method: "POST",
        headers: {
          Authorization: "Bearer donor-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400);
    }
  });

  it("rejects arbitrary, cross-donor, and nonexistent S3 object keys without creating a listing", async () => {
    const basePayload = {
      foodName: "Hot Dal & Rice",
      category: "cooked_meal",
      quantity: 50,
      quantityUnit: "plates",
      foodType: "vegetarian",
      preparedAt: pastIso(15),
      safeUntil: futureIso(180),
      pickupAddress: "Fatehgunj Main Road, Vadodara",
      location: { type: "Point", coordinates: [73.1812, 22.3072] },
    };

    // Arbitrary key
    const arbitraryRes = await fetch(`${baseUrl}/api/v1/listings`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...basePayload,
        imageObjectKeys: ["../other/hack.jpg"],
      }),
    });
    assert.equal(arbitraryRes.status, 403);

    // Cross-donor key
    const otherDonorKey = "users/sub-donor-2/food-listings/photo.jpg";
    fakeSdk.putFakeObject(otherDonorKey, "image/jpeg", 50000);
    const crossDonorRes = await fetch(`${baseUrl}/api/v1/listings`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...basePayload,
        imageObjectKeys: [otherDonorKey],
      }),
    });
    assert.equal(crossDonorRes.status, 403);

    // Nonexistent object key owned by donor 1
    const missingKey = "users/sub-donor-1/food-listings/not-uploaded.jpg";
    const missingRes = await fetch(`${baseUrl}/api/v1/listings`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...basePayload,
        imageObjectKeys: [missingKey],
      }),
    });
    assert.equal(missingRes.status, 400);
    assert.equal(listingRepo.countAll(), 0);
  });

  it("creates listing with verified S3 image, retrieves presigned GET URLs, and enforces ownership isolation", async () => {
    const presignRes = await fetch(`${baseUrl}/api/v1/uploads/presigned-url`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fileName: "biryani.webp",
        contentType: "image/webp",
        size: 250000,
      }),
    });
    const { objectKey } = (await presignRes.json()) as { objectKey: string };
    fakeSdk.putFakeObject(objectKey, "image/webp", 250000);

    const createRes = await fetch(`${baseUrl}/api/v1/listings`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        foodName: "Saffron Biryani Trays",
        description: "Packed in sealed stainless gastro pans.",
        category: "cooked_meal",
        quantity: 120,
        quantityUnit: "plates",
        foodType: "vegetarian",
        preparedAt: pastIso(15),
        safeUntil: futureIso(150),
        pickupAddress: "R.C. Dutt Road, Alkapuri, Vadodara",
        location: { type: "Point", coordinates: [73.1765, 22.3094] },
        imageObjectKeys: [objectKey],
      }),
    });

    assert.equal(createRes.status, 201);
    const createdBody = (await createRes.json()) as { listing: FoodListing };
    assert.equal(createdBody.listing.donorId, donor1Id);
    assert.equal(createdBody.listing.status, "available");
    assert.equal(createdBody.listing.images.length, 1);
    assert.equal(createdBody.listing.images[0].objectKey, objectKey);

    // Owner can fetch listing and presigned GET image URLs
    const getOwnRes = await fetch(
      `${baseUrl}/api/v1/listings/${createdBody.listing.id}`,
      {
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    assert.equal(getOwnRes.status, 200);

    const imagesRes = await fetch(
      `${baseUrl}/api/v1/listings/${createdBody.listing.id}/images`,
      {
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    assert.equal(imagesRes.status, 200);
    const imagesBody = (await imagesRes.json()) as {
      images: Array<{ url: string; expiresIn: number; objectKey: string }>;
    };
    assert.equal(imagesBody.images.length, 1);
    assert.equal(imagesBody.images[0].expiresIn, 300);
    assert.ok(imagesBody.images[0].url.includes(objectKey));

    // Donor 2 receives 404 for Donor 1's listing and image URLs
    const getOtherRes = await fetch(
      `${baseUrl}/api/v1/listings/${createdBody.listing.id}`,
      {
        headers: { Authorization: "Bearer donor-2-token" },
      }
    );
    assert.equal(getOtherRes.status, 404);

    const imagesOtherRes = await fetch(
      `${baseUrl}/api/v1/listings/${createdBody.listing.id}/images`,
      {
        headers: { Authorization: "Bearer donor-2-token" },
      }
    );
    assert.equal(imagesOtherRes.status, 404);
  });

  it("supports pagination, newest-first sorting, and status filtering on GET /api/v1/listings/mine", async () => {
    for (let i = 1; i <= 3; i++) {
      await fetch(`${baseUrl}/api/v1/listings`, {
        method: "POST",
        headers: {
          Authorization: "Bearer donor-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          foodName: `Batch ${i}`,
          category: "snacks",
          quantity: i * 10,
          quantityUnit: "packets",
          preparedAt: pastIso(10),
          safeUntil: futureIso(120),
          pickupAddress: "Sayajigunj Plaza, Vadodara",
          location: { type: "Point", coordinates: [73.18, 22.31] },
        }),
      });
    }

    // Seed another donor's listing to verify isolation
    await fetch(`${baseUrl}/api/v1/listings`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-2-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        foodName: "Donor 2 Private Batch",
        category: "bread",
        quantity: 15,
        quantityUnit: "kg",
        preparedAt: pastIso(10),
        safeUntil: futureIso(120),
        pickupAddress: "Manjalpur Road, Vadodara",
        location: { type: "Point", coordinates: [73.19, 22.28] },
      }),
    });

    const page1Res = await fetch(
      `${baseUrl}/api/v1/listings/mine?page=1&limit=2&status=available`,
      { headers: { Authorization: "Bearer donor-1-token" } }
    );
    assert.equal(page1Res.status, 200);
    const page1Body = (await page1Res.json()) as {
      listings: FoodListing[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    };
    assert.equal(page1Body.pagination.total, 3);
    assert.equal(page1Body.pagination.totalPages, 2);
    assert.equal(page1Body.listings.length, 2);
    assert.equal(page1Body.listings[0].foodName, "Batch 3");
    assert.equal(page1Body.listings[1].foodName, "Batch 2");

    const page2Res = await fetch(
      `${baseUrl}/api/v1/listings/mine?page=2&limit=2`,
      { headers: { Authorization: "Bearer donor-1-token" } }
    );
    const page2Body = (await page2Res.json()) as { listings: FoodListing[] };
    assert.equal(page2Body.listings.length, 1);
    assert.equal(page2Body.listings[0].foodName, "Batch 1");
  });

  it("updates permitted listing fields, blocks disallowed updates, and handles safe cancellation transitions", async () => {
    const createRes = await fetch(`${baseUrl}/api/v1/listings`, {
      method: "POST",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        foodName: "Evening Curry Trays",
        category: "cooked_meal",
        quantity: 30,
        quantityUnit: "kg",
        preparedAt: pastIso(15),
        safeUntil: futureIso(120),
        pickupAddress: "Raopura Tower, Vadodara",
        location: { type: "Point", coordinates: [73.2, 22.3] },
      }),
    });
    const { listing } = (await createRes.json()) as { listing: FoodListing };

    // Valid update
    const patchRes = await fetch(`${baseUrl}/api/v1/listings/${listing.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer donor-1-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        foodName: "Evening Paneer Curry Trays",
        quantity: 35,
      }),
    });
    assert.equal(patchRes.status, 200);
    const patchBody = (await patchRes.json()) as { listing: FoodListing };
    assert.equal(patchBody.listing.foodName, "Evening Paneer Curry Trays");
    assert.equal(patchBody.listing.quantity, 35);

    // Disallowed status update via PATCH
    const badPatchRes = await fetch(
      `${baseUrl}/api/v1/listings/${listing.id}`,
      {
        method: "PATCH",
        headers: {
          Authorization: "Bearer donor-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "collected" }),
      }
    );
    assert.equal(badPatchRes.status, 400);

    // Donor 2 cannot update Donor 1's listing
    const crossPatchRes = await fetch(
      `${baseUrl}/api/v1/listings/${listing.id}`,
      {
        method: "PATCH",
        headers: {
          Authorization: "Bearer donor-2-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ quantity: 99 }),
      }
    );
    assert.equal(crossPatchRes.status, 404);

    // Cancel listing
    const cancelRes = await fetch(
      `${baseUrl}/api/v1/listings/${listing.id}/cancel`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    assert.equal(cancelRes.status, 200);
    const cancelBody = (await cancelRes.json()) as { listing: FoodListing };
    assert.equal(cancelBody.listing.status, "cancelled");

    // Cannot edit cancelled listing
    const editCancelledRes = await fetch(
      `${baseUrl}/api/v1/listings/${listing.id}`,
      {
        method: "PATCH",
        headers: {
          Authorization: "Bearer donor-1-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ quantity: 40 }),
      }
    );
    assert.equal(editCancelledRes.status, 409);

    // Cannot cancel collected listing
    const collectedId = new mongoose.Types.ObjectId().toString();
    listingRepo.seed({
      ...listing,
      id: collectedId,
      status: "collected" as ListingStatus,
    });
    const cancelCollectedRes = await fetch(
      `${baseUrl}/api/v1/listings/${collectedId}/cancel`,
      {
        method: "POST",
        headers: { Authorization: "Bearer donor-1-token" },
      }
    );
    assert.equal(cancelCollectedRes.status, 409);
  });
});
