import { after, before, describe, it } from "node:test";
import { createServer } from "vite";

describe("Frontend Phase 7 (Subphase 7.1): Volunteer API & Shared Notifications", () => {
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
    suite = await viteServer.ssrLoadModule("/tests/volunteer-suite.tsx");
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  it("shares notification API & NotificationCenterPopover across NGO and volunteer without breaking NGO behavior", async () => {
    await suite.testSharedNotificationClientAndPopovers();
  });

  it("handles volunteer rescues, pickup OTP verification, S3 proof uploads, failed uploads, and restricted endpoints", async () => {
    await suite.testVolunteerApiClientOperationsAndBoundaries();
  });

  it("renders VolunteerRescueConsole with real details, read-only delivery status, S3 proof previews, and strict lifecycle locks", async () => {
    await suite.testSubphase72VolunteerRescueConsoleAndLifecycle();
  });

  it("integrates VolunteerPortalPage, shared /pickups routing, AppLayout VolunteerNotificationPopover, and removes DemoStoreContext for volunteers", async () => {
    await suite.testSubphase73VolunteerDashboardRoutingAndNotifications();
  });

  it("enforces Phase 7.4 security boundaries, client capability restrictions, and non-participant/lifecycle rejections", async () => {
    await suite.testSubphase74SecurityAndAuthorizationBoundaries();
  });
});
