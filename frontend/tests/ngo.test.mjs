import { after, before, describe, it } from "node:test";
import { createServer } from "vite";

describe("Frontend Phase 6: NGO Workflow Backend Integration", () => {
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
    suite = await viteServer.ssrLoadModule("/tests/ngo-suite.tsx");
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  it("handles NGO profile registration, retrieval, edit, resubmission, and verification state views", async () => {
    await suite.testNgoProfileCreateRetrieveUpdateSubmitAndStates();
  });

  it("retrieves NGO marketplace offers, handles accept/reject, expired offers, and conflicts", async () => {
    await suite.testMarketplaceOffersAcceptRejectAndConflicts();
  });

  it("discovers eligible volunteers, assigns/reassigns rescues, verifies delivery OTP, and uploads S3 delivery proof", async () => {
    await suite.testVolunteersRescueDispatchOtpAndProofs();
  });

  it("integrates real NGO notifications, unread counts, read-all, and 401/400 error handling", async () => {
    await suite.testNotificationsAuthAndErrors();
  });

  it("allows verified NGOs and authenticated volunteers on /pickups while blocking unverified NGOs", async () => {
    await suite.testSharedPickupsRouteGuardBehavior();
  });
});
