import assert from "node:assert/strict";
import http from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import express from "express";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import {
  createRequireAuth,
  requireRole,
} from "../src/middleware/auth.middleware.js";
import { errorMiddleware } from "../src/middleware/error.middleware.js";
import type {
  CognitoTokenVerifier,
  VerifiedCognitoIdentity,
} from "../src/modules/auth/auth.types.js";
import { createCognitoTokenVerifier } from "../src/modules/auth/cognito.service.js";
import { UserModel, toPublicUserProfile } from "../src/modules/users/user.model.js";
import type { UserRepository } from "../src/modules/users/user.service.js";
import type {
  UpdateMyProfileInput,
  UserProfile,
} from "../src/modules/users/user.types.js";
import { ApiError } from "../src/utils/apiError.js";

function createInMemoryUserRepository(): UserRepository & {
  seed(profile: UserProfile): void;
  clear(): void;
} {
  const store = new Map<string, UserProfile>();
  let sequence = 1;

  return {
    seed(profile: UserProfile): void {
      store.set(profile.cognitoSub, { ...profile });
    },
    clear(): void {
      store.clear();
    },
    async upsertFromCognitoIdentity(
      identity: VerifiedCognitoIdentity
    ): Promise<UserProfile> {
      const existing = store.get(identity.cognitoSub);
      const now = new Date();

      if (existing) {
        const updated: UserProfile = {
          ...existing,
          email: identity.email
            ? identity.email.toLowerCase().trim()
            : existing.email,
          fullName: identity.fullName
            ? identity.fullName.trim()
            : existing.fullName,
          updatedAt: now,
        };
        store.set(identity.cognitoSub, updated);
        return { ...updated };
      }

      const created: UserProfile = {
        id: `usr-test-${sequence++}`,
        cognitoSub: identity.cognitoSub,
        email: identity.email ? identity.email.toLowerCase().trim() : null,
        fullName:
          identity.fullName?.trim() ||
          identity.email?.split("@")[0] ||
          identity.username ||
          "FoodRescue User",
        phoneNumber: null,
        role: "donor",
        accountStatus: "active",
        ngoVerificationStatus: "not_applicable",
        createdAt: now,
        updatedAt: now,
      };
      store.set(identity.cognitoSub, created);
      return { ...created };
    },
    async findByCognitoSub(cognitoSub: string): Promise<UserProfile | null> {
      const found = store.get(cognitoSub);
      return found ? { ...found } : null;
    },
    async updateProfileBySub(
      cognitoSub: string,
      updates: UpdateMyProfileInput
    ): Promise<UserProfile | null> {
      const existing = store.get(cognitoSub);
      if (!existing) return null;

      const updated: UserProfile = {
        ...existing,
        fullName:
          updates.fullName !== undefined
            ? updates.fullName.trim()
            : existing.fullName,
        phoneNumber:
          updates.phoneNumber !== undefined
            ? updates.phoneNumber === null
              ? null
              : updates.phoneNumber.trim()
            : existing.phoneNumber,
        updatedAt: new Date(),
      };
      store.set(cognitoSub, updated);
      return { ...updated };
    },
  };
}

function createMockCognitoVerifier(): CognitoTokenVerifier {
  const tokenMap: Record<string, VerifiedCognitoIdentity> = {
    "valid-donor-token": {
      cognitoSub: "sub-donor-001",
      email: "Donor.One@Example.org",
      fullName: "Vikram Desai",
      username: "vikram",
      tokenUse: "access",
      scope: ["openid", "email", "profile"],
    },
    "valid-donor-updated-claims-token": {
      cognitoSub: "sub-donor-001",
      email: "vikram.updated@example.org",
      fullName: "Vikram K. Desai",
      username: "vikram",
      tokenUse: "access",
      scope: ["openid", "email", "profile"],
    },
    "valid-ngo-token": {
      cognitoSub: "sub-ngo-001",
      email: "coordinator@sevaashram.org",
      fullName: "Meera Deshmukh",
      username: "meera",
      tokenUse: "access",
      scope: ["openid", "email"],
    },
    "valid-volunteer-token": {
      cognitoSub: "sub-vol-001",
      email: "rohan@volunteer.org",
      fullName: "Rohan Patel",
      username: "rohan",
      tokenUse: "access",
      scope: ["openid"],
    },
    "valid-admin-token": {
      cognitoSub: "sub-admin-001",
      email: "admin@foodrescue.org",
      fullName: "Arjun Mehta",
      username: "arjun",
      tokenUse: "access",
      scope: ["openid"],
    },
    "valid-suspended-token": {
      cognitoSub: "sub-suspended-001",
      email: "suspended@example.org",
      fullName: "Suspended Account",
      username: "suspended",
      tokenUse: "access",
      scope: ["openid"],
    },
  };

  return {
    async verifyAccessToken(token: string): Promise<VerifiedCognitoIdentity> {
      if (token === "expired-jwt-token") {
        throw new ApiError(
          401,
          "Authentication token has expired.",
          "AUTH_TOKEN_EXPIRED"
        );
      }
      const match = tokenMap[token];
      if (!match) {
        throw new ApiError(
          401,
          "Invalid authentication token.",
          "AUTH_INVALID_TOKEN"
        );
      }
      return match;
    },
  };
}

async function startTestServer(app: express.Express): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Failed to bind ephemeral test port");
  }
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

describe("Environment configuration validation", () => {
  it("loads defaults when optional Cognito and DB vars are omitted", () => {
    const cfg = loadEnv({});
    assert.equal(cfg.port, 5000);
    assert.equal(cfg.nodeEnv, "development");
    assert.equal(cfg.cognito.isConfigured, false);
  });

  it("rejects mismatched AWS_REGION and COGNITO_USER_POOL_ID prefix", () => {
    assert.throws(
      () =>
        loadEnv({
          AWS_REGION: "us-east-1",
          COGNITO_USER_POOL_ID: "ap-south-1_Pool12345",
          COGNITO_CLIENT_ID: "1234567890abcdef",
        }),
      /COGNITO_USER_POOL_ID region prefix must match AWS_REGION/
    );
  });

  it("accepts valid Cognito environment configuration", () => {
    const cfg = loadEnv({
      AWS_REGION: "ap-south-1",
      COGNITO_USER_POOL_ID: "ap-south-1_AbCdEf123",
      COGNITO_CLIENT_ID: "1h2j3k4l5m6n7o8p9q0r",
    });
    assert.equal(cfg.cognito.isConfigured, true);
    assert.equal(cfg.cognito.region, "ap-south-1");
  });
});

describe("Cognito verifier service", () => {
  it("throws 503 AUTH_SERVICE_UNAVAILABLE when Cognito env vars are missing", async () => {
    const verifier = createCognitoTokenVerifier({
      region: undefined,
      userPoolId: undefined,
      clientId: undefined,
      isConfigured: false,
    });

    await assert.rejects(
      () => verifier.verifyAccessToken("any.jwt.token"),
      (err: unknown) =>
        err instanceof ApiError &&
        err.statusCode === 503 &&
        err.code === "AUTH_SERVICE_UNAVAILABLE"
    );
  });

  it("rejects malformed JWT tokens with 401 AUTH_INVALID_TOKEN", async () => {
    const verifier = createCognitoTokenVerifier({
      region: "ap-south-1",
      userPoolId: "ap-south-1_AbCdEf123",
      clientId: "1h2j3k4l5m6n7o8p9q0r",
      isConfigured: true,
    });

    await assert.rejects(
      () => verifier.verifyAccessToken("not-a-valid-jwt"),
      (err: unknown) =>
        err instanceof ApiError &&
        err.statusCode === 401 &&
        err.code === "AUTH_INVALID_TOKEN"
    );
  });
});

describe("Mongoose UserModel schema & serializer", () => {
  it("enforces schema defaults and strips internal fields in toPublicUserProfile", () => {
    const doc = new UserModel({
      cognitoSub: "sub-schema-1",
      email: "  USER@Example.COM ",
      fullName: "  Test User ",
    });

    const validationError = doc.validateSync();
    assert.equal(validationError, undefined);
    assert.equal(doc.role, "donor");
    assert.equal(doc.accountStatus, "active");
    assert.equal(doc.ngoVerificationStatus, "not_applicable");
    assert.equal(doc.email, "user@example.com");

    const publicProfile = toPublicUserProfile(doc);
    assert.equal(publicProfile.cognitoSub, "sub-schema-1");
    assert.equal(publicProfile.email, "user@example.com");
    assert.equal(publicProfile.role, "donor");
    assert.equal("password" in publicProfile, false);
  });
});

describe("Module 2 HTTP endpoints: /api/v1/auth & /api/v1/users", () => {
  const userRepo = createInMemoryUserRepository();
  const mockVerifier = createMockCognitoVerifier();
  let dbReady = true;
  let baseUrl = "";
  let closeServer: () => Promise<void>;

  before(async () => {
    const app = createApp({
      authVerifier: mockVerifier,
      userRepository: userRepo,
      checkDatabaseReady: () => dbReady,
    });
    const started = await startTestServer(app);
    baseUrl = started.baseUrl;
    closeServer = started.close;
  });

  after(async () => {
    await closeServer();
  });

  beforeEach(() => {
    dbReady = true;
    userRepo.clear();
  });

  it("rejects missing Authorization header with 401", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/me`);
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(res.status, 401);
    assert.equal(body.error.code, "AUTH_MISSING_TOKEN");
  });

  it("rejects malformed Bearer Authorization header with 401", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: "Basic abc123" },
    });
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(res.status, 401);
    assert.equal(body.error.code, "AUTH_INVALID_FORMAT");
  });

  it("rejects invalid JWT with 401", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: "Bearer tampered-or-invalid-token" },
    });
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(res.status, 401);
    assert.equal(body.error.code, "AUTH_INVALID_TOKEN");
  });

  it("rejects expired JWT with 401", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: "Bearer expired-jwt-token" },
    });
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(res.status, 401);
    assert.equal(body.error.code, "AUTH_TOKEN_EXPIRED");
  });

  it("creates initial donor profile on GET /api/v1/auth/me for new Cognito user", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: "Bearer valid-donor-token" },
    });
    const body = (await res.json()) as { user: UserProfile };
    assert.equal(res.status, 200);
    assert.equal(body.user.cognitoSub, "sub-donor-001");
    assert.equal(body.user.email, "donor.one@example.org");
    assert.equal(body.user.fullName, "Vikram Desai");
    assert.equal(body.user.role, "donor");
    assert.equal(body.user.accountStatus, "active");
    assert.equal(body.user.ngoVerificationStatus, "not_applicable");
  });

  it("synchronizes trusted email and name claims while preserving NGO role and verification status", async () => {
    userRepo.seed({
      id: "usr-ngo-existing",
      cognitoSub: "sub-ngo-001",
      email: "old-email@sevaashram.org",
      fullName: "Old Name",
      phoneNumber: "+91 98250 11420",
      role: "ngo",
      accountStatus: "active",
      ngoVerificationStatus: "verified",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await fetch(`${baseUrl}/api/v1/auth/me?role=admin`, {
      headers: { Authorization: "Bearer valid-ngo-token" },
    });
    const body = (await res.json()) as { user: UserProfile };
    assert.equal(res.status, 200);
    assert.equal(body.user.email, "coordinator@sevaashram.org");
    assert.equal(body.user.fullName, "Meera Deshmukh");
    assert.equal(body.user.role, "ngo");
    assert.equal(body.user.ngoVerificationStatus, "verified");
    assert.equal(body.user.phoneNumber, "+91 98250 11420");
  });

  it("returns 503 when database is unavailable on auth/me and leaves /health unaffected by Cognito config", async () => {
    dbReady = false;
    const res = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: "Bearer valid-donor-token" },
    });
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(res.status, 503);
    assert.equal(body.error.code, "DATABASE_UNAVAILABLE");

    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 503);
  });

  it("returns current user profile on GET /api/v1/users/me", async () => {
    await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: "Bearer valid-donor-token" },
    });

    const res = await fetch(`${baseUrl}/api/v1/users/me`, {
      headers: { Authorization: "Bearer valid-donor-token" },
    });
    const body = (await res.json()) as { user: UserProfile };
    assert.equal(res.status, 200);
    assert.equal(body.user.cognitoSub, "sub-donor-001");
    assert.equal(body.user.role, "donor");
  });

  it("updates permitted fields on PATCH /api/v1/users/me", async () => {
    await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: "Bearer valid-donor-token" },
    });

    const res = await fetch(`${baseUrl}/api/v1/users/me`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer valid-donor-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fullName: "Vikram Updated",
        phoneNumber: "+91 98250 55555",
      }),
    });
    const body = (await res.json()) as { user: UserProfile };
    assert.equal(res.status, 200);
    assert.equal(body.user.fullName, "Vikram Updated");
    assert.equal(body.user.phoneNumber, "+91 98250 55555");
    assert.equal(body.user.role, "donor");
  });

  it("rejects unauthorized profile update fields (role, cognitoSub, accountStatus, ngoVerificationStatus)", async () => {
    await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: "Bearer valid-donor-token" },
    });

    const forbiddenPayloads = [
      { fullName: "Hacker", role: "admin" },
      { cognitoSub: "sub-other" },
      { accountStatus: "suspended" },
      { ngoVerificationStatus: "verified" },
      {},
    ];

    for (const payload of forbiddenPayloads) {
      const res = await fetch(`${baseUrl}/api/v1/users/me`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer valid-donor-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as { error: { code: string } };
      assert.equal(res.status, 400);
      assert.equal(body.error.code, "VALIDATION_ERROR");
    }
  });

  it("rejects suspended accounts on GET /auth/me, GET /users/me, and PATCH /users/me with 403", async () => {
    userRepo.seed({
      id: "usr-suspended",
      cognitoSub: "sub-suspended-001",
      email: "suspended@example.org",
      fullName: "Suspended Account",
      phoneNumber: null,
      role: "donor",
      accountStatus: "suspended",
      ngoVerificationStatus: "not_applicable",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const authMeRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: "Bearer valid-suspended-token" },
    });
    assert.equal(authMeRes.status, 403);
    assert.equal(
      ((await authMeRes.json()) as { error: { code: string } }).error.code,
      "ACCOUNT_SUSPENDED"
    );

    const getUserRes = await fetch(`${baseUrl}/api/v1/users/me`, {
      headers: { Authorization: "Bearer valid-suspended-token" },
    });
    assert.equal(getUserRes.status, 403);

    const patchUserRes = await fetch(`${baseUrl}/api/v1/users/me`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer valid-suspended-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fullName: "Try Reactivate" }),
    });
    assert.equal(patchUserRes.status, 403);
  });
});

describe("Role-based access control middleware (requireAuth + requireRole)", () => {
  const userRepo = createInMemoryUserRepository();
  const mockVerifier = createMockCognitoVerifier();
  let baseUrl = "";
  let closeServer: () => Promise<void>;

  before(async () => {
    const rbacApp = express();
    const auth = createRequireAuth({
      verifier: mockVerifier,
      checkDatabaseReady: () => true,
      findUserBySub: (sub) => userRepo.findByCognitoSub(sub),
    });

    rbacApp.get("/donor-only", auth, requireRole("donor"), (_req, res) => {
      res.status(200).json({ ok: true, scope: "donor" });
    });
    rbacApp.get("/ngo-only", auth, requireRole("ngo"), (_req, res) => {
      res.status(200).json({ ok: true, scope: "ngo" });
    });
    rbacApp.get(
      "/volunteer-only",
      auth,
      requireRole("volunteer"),
      (_req, res) => {
        res.status(200).json({ ok: true, scope: "volunteer" });
      }
    );
    rbacApp.get("/admin-only", auth, requireRole("admin"), (_req, res) => {
      res.status(200).json({ ok: true, scope: "admin" });
    });
    rbacApp.use(errorMiddleware);

    const started = await startTestServer(rbacApp);
    baseUrl = started.baseUrl;
    closeServer = started.close;
  });

  after(async () => {
    await closeServer();
  });

  beforeEach(() => {
    userRepo.clear();
    const now = new Date();
    userRepo.seed({
      id: "u1",
      cognitoSub: "sub-donor-001",
      email: "donor@example.org",
      fullName: "Donor",
      phoneNumber: null,
      role: "donor",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
    userRepo.seed({
      id: "u2",
      cognitoSub: "sub-ngo-001",
      email: "ngo@example.org",
      fullName: "NGO",
      phoneNumber: null,
      role: "ngo",
      accountStatus: "active",
      ngoVerificationStatus: "pending",
      createdAt: now,
      updatedAt: now,
    });
    userRepo.seed({
      id: "u3",
      cognitoSub: "sub-vol-001",
      email: "vol@example.org",
      fullName: "Volunteer",
      phoneNumber: null,
      role: "volunteer",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
    userRepo.seed({
      id: "u4",
      cognitoSub: "sub-admin-001",
      email: "admin@example.org",
      fullName: "Admin",
      phoneNumber: null,
      role: "admin",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
      createdAt: now,
      updatedAt: now,
    });
  });

  it("enforces role permissions accurately across donor, ngo, volunteer, and admin", async () => {
    const cases = [
      { path: "/donor-only", token: "valid-donor-token", expected: 200 },
      { path: "/donor-only", token: "valid-ngo-token", expected: 403 },
      { path: "/ngo-only", token: "valid-ngo-token", expected: 200 },
      { path: "/ngo-only", token: "valid-donor-token", expected: 403 },
      { path: "/volunteer-only", token: "valid-volunteer-token", expected: 200 },
      { path: "/volunteer-only", token: "valid-admin-token", expected: 403 },
      { path: "/admin-only", token: "valid-admin-token", expected: 200 },
      { path: "/admin-only", token: "valid-donor-token", expected: 403 },
    ];

    for (const c of cases) {
      const res = await fetch(`${baseUrl}${c.path}`, {
        headers: { Authorization: `Bearer ${c.token}` },
      });
      assert.equal(res.status, c.expected, `Failed for ${c.path} with ${c.token}`);
    }
  });
});
