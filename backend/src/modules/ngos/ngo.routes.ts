import { Router, type RequestHandler } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import { createNgoController, ngoController } from "./ngo.controller.js";

export interface NgoRoutesDependencies {
  authMiddleware?: RequestHandler;
  controller?: ReturnType<typeof createNgoController>;
}

export function createNgoRouter(deps: NgoRoutesDependencies = {}): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireAuth();
  const controller = deps.controller ?? ngoController;
  const ngoGuard = [authMiddleware, requireRole("ngo")];

  router.post("/profile", ...ngoGuard, controller.registerNgoProfile);
  router.get("/profile/me", ...ngoGuard, controller.getMyNgoProfile);
  router.patch("/profile/me", ...ngoGuard, controller.updateMyNgoProfile);
  router.post("/profile/submit", ...ngoGuard, controller.submitForVerification);

  router.get(
    "/volunteers/eligible",
    ...ngoGuard,
    controller.listEligibleVolunteers
  );
  router.get("/verified", authMiddleware, controller.listVerifiedNgos);
  router.get("/:id", authMiddleware, controller.getVerifiedNgoById);

  return router;
}

export const ngoRouter = createNgoRouter();
