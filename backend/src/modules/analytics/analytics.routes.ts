import { Router, type RequestHandler } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import { createAnalyticsController } from "./analytics.controller.js";
import {
  defaultAnalyticsService,
  type AnalyticsService,
} from "./analytics.service.js";

export interface AnalyticsRouterDependencies {
  authMiddleware?: RequestHandler;
  analyticsService?: AnalyticsService;
  controller?: ReturnType<typeof createAnalyticsController>;
}

export function createAnalyticsRouter(
  deps: AnalyticsRouterDependencies = {}
): Router {
  const router = Router();
  const auth = deps.authMiddleware ?? requireAuth();
  const controller =
    deps.controller ??
    createAnalyticsController(deps.analyticsService ?? defaultAnalyticsService);

  router.use(auth);

  router.get("/overview", controller.getPlatformOverview);
  router.get("/trends", controller.getImpactTrends);
  router.get("/donor", requireRole("donor"), controller.getDonorAnalytics);
  router.get("/ngo", requireRole("ngo"), controller.getNgoAnalytics);
  router.get(
    "/volunteer",
    requireRole("volunteer"),
    controller.getVolunteerAnalytics
  );

  return router;
}

export const analyticsRouter = createAnalyticsRouter();
