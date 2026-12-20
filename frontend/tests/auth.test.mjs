import { after, before, describe, it } from "node:test";
import { createServer } from "vite";

describe("Frontend Phase 3: Cognito Authentication & Route Protection", () => {
  let viteServer;
  let suite;

  before(async () => {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => {
        store.set(k, String(v));
      },
      removeItem: (k) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
      key: (idx) => Array.from(store.keys())[idx] ?? null,
      get length() {
        return store.size;
      },
    };

    viteServer = await createServer({
      server: { middlewareMode: true },
      appType: "custom",
      logLevel: "silent",
    });
    suite = await viteServer.ssrLoadModule("/tests/auth-suite.tsx");
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  it("validates public Cognito environment configuration cleanly", async () => {
    await suite.testEnvironmentConfigValidation();
  });

  it("handles successful and failed Cognito sign-in flows", async () => {
    await suite.testSuccessfulAndFailedLogin();
  });

  it("handles donor registration and confirmation code verification", async () => {
    await suite.testRegistrationAndConfirmation();
  });

  it("restores active sessions and clears tokens on sign-out", async () => {
    await suite.testSessionRestorationAndLogout();
  });

  it("attaches Cognito access tokens and handles expired (401) and suspended (403) responses", async () => {
    await suite.testTokenAttachmentExpiredAndSuspendedHandling();
  });

  it("enforces unauthenticated and backend role-based route protection", async () => {
    await suite.testRouteProtectionAndRoleGuards();
  });

  it("handles pending NGO banner, suspended account UI, and prevents self-service role escalation", async () => {
    await suite.testPendingNgoSuspendedUiAndNoRoleEscalation();
  });

  it("blocks pending/rejected NGOs from verified-NGO operations and ignores localStorage role tampering", async () => {
    await suite.testPendingRejectedNgoRestrictionsAndLocalStorageTampering();
  });
});
