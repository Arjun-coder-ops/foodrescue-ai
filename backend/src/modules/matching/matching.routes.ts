import { Router, type RequestHandler } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import {
  createMatchingController,
  matchingController,
} from "./matching.controller.js";

export interface MatchingRoutesDependencies {
  authMiddleware?: RequestHandler;
  controller?: ReturnType<typeof createMatchingController>;
}

export function createMatchingListingRouter(
  deps: MatchingRoutesDependencies = {}
): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireAuth();
  const controller = deps.controller ?? matchingController;
  const donorGuard = [authMiddleware, requireRole("donor")];

  router.post("/:id/match", ...donorGuard, controller.generateMatches);
  router.get("/:id/offers", ...donorGuard, controller.getOffersForListing);

  return router;
}

export function createMatchingNgoRouter(
  deps: MatchingRoutesDependencies = {}
): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireAuth();
  const controller = deps.controller ?? matchingController;
  const ngoGuard = [authMiddleware, requireRole("ngo")];

  router.get("/offers", ...ngoGuard, controller.getOffersForNgo);
  router.get("/offers/:offerId", ...ngoGuard, controller.getOfferByIdForNgo);
  router.post("/offers/:offerId/accept", ...ngoGuard, controller.acceptOffer);
  router.post("/offers/:offerId/reject", ...ngoGuard, controller.rejectOffer);

  return router;
}

export const matchingListingRouter = createMatchingListingRouter();
export const matchingNgoRouter = createMatchingNgoRouter();
