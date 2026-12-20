import { Router, type RequestHandler } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import { createAnalyticsController } from "../analytics/analytics.controller.js";
import {
  adminNgoController,
  createAdminNgoController,
} from "./admin-ngos.controller.js";
import {
  createAdminOpsController,
  type AdminOpsController,
} from "./admin-ops.controller.js";

export interface AdminRoutesDependencies {
  authMiddleware?: RequestHandler;
  ngoController?: ReturnType<typeof createAdminNgoController>;
  analyticsController?: ReturnType<typeof createAnalyticsController>;
  opsController?: AdminOpsController;
}

export function createAdminRouter(deps: AdminRoutesDependencies = {}): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireAuth();
  const ngoCtrl = deps.ngoController ?? adminNgoController;
  const analyticsCtrl =
    deps.analyticsController ?? createAnalyticsController();
  const opsCtrl = deps.opsController ?? createAdminOpsController();
  const adminGuard = [authMiddleware, requireRole("admin")];

  router.get("/ngos", ...adminGuard, ngoCtrl.listNgosForVerification);
  router.get("/ngos/:id", ...adminGuard, ngoCtrl.getNgoVerificationDetails);
  router.post("/ngos/:id/approve", ...adminGuard, ngoCtrl.approveNgo);
  router.post("/ngos/:id/reject", ...adminGuard, ngoCtrl.rejectNgo);

  router.get(
    "/analytics/overview",
    ...adminGuard,
    analyticsCtrl.getAdminOverview
  );
  router.get(
    "/analytics/trends",
    ...adminGuard,
    analyticsCtrl.getAdminTrends
  );

  router.get("/listings", ...adminGuard, opsCtrl.listOperationalListings);
  router.get("/rescues", ...adminGuard, opsCtrl.listOperationalRescues);

  return router;
}

export const adminRouter = createAdminRouter();
