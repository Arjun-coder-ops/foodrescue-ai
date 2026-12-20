import { Router, type RequestHandler } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import {
  createListingController,
  listingController,
} from "./listing.controller.js";

export interface ListingRoutesDependencies {
  authMiddleware?: RequestHandler;
  controller?: ReturnType<typeof createListingController>;
}

export function createListingRouter(
  deps: ListingRoutesDependencies = {}
): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireAuth();
  const controller = deps.controller ?? listingController;
  const donorGuard = [authMiddleware, requireRole("donor")];

  router.post("/", ...donorGuard, controller.createListing);
  router.get("/mine", ...donorGuard, controller.listMyListings);
  router.get("/:id", ...donorGuard, controller.getMyListingById);
  router.get("/:id/images", ...donorGuard, controller.getMyListingImageUrls);
  router.patch("/:id", ...donorGuard, controller.updateMyListing);
  router.post("/:id/cancel", ...donorGuard, controller.cancelMyListing);

  return router;
}

export const listingRouter = createListingRouter();
