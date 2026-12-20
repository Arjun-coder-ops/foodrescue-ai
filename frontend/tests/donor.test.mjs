import { after, before, describe, it } from "node:test";
import { createServer } from "vite";

describe("Frontend Phase 5: Donor Workflow Backend Integration", () => {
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
    suite = await viteServer.ssrLoadModule("/tests/donor-suite.tsx");
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  it("retrieves paginated donor listings with Bearer token and renders cards without demo OTPs or raw keys", async () => {
    await suite.testDonorDashboardRetrieval();
  });

  it("validates listing creation inputs and maps payload to exact backend GeoJSON schema", async () => {
    await suite.testListingCreationAndValidation();
  });

  it("formats backend 400 VALIDATION_ERROR responses and field details clearly", async () => {
    await suite.testBackendValidationErrors();
  });

  it("handles presigned S3 image upload success, MIME/size checks, and blocks listing creation on failed uploads", async () => {
    await suite.testImageUploadSuccessAndFailure();
  });

  it("retrieves listing details, presigned image URLs, and submits edit and cancellation requests", async () => {
    await suite.testDetailImagesEditAndCancel();
  });

  it("handles missing/expired tokens (401), unauthorized access, and lifecycle conflict errors (409)", async () => {
    await suite.testUnauthorizedExpiredAndLifecycleErrors();
  });
});
