import { Router, type RequestHandler } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import {
  createPickupController,
  pickupController,
} from "./pickup.controller.js";

export interface PickupRoutesDependencies {
  authMiddleware?: RequestHandler;
  controller?: ReturnType<typeof createPickupController>;
}

export function createPickupRouter(
  deps: PickupRoutesDependencies = {}
): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireAuth();
  const controller = deps.controller ?? pickupController;

  // Role-specific list endpoints must precede /:id
  router.post("/", authMiddleware, requireRole("ngo"), controller.assignVolunteer);
  router.get("/ngo", authMiddleware, requireRole("ngo"), controller.listNgoRescues);
  router.get(
    "/volunteer",
    authMiddleware,
    requireRole("volunteer"),
    controller.listVolunteerRescues
  );
  router.get(
    "/donor",
    authMiddleware,
    requireRole("donor"),
    controller.listDonorRescues
  );

  router.get("/:id", authMiddleware, controller.getRescueDetails);
  router.patch(
    "/:id/reassign",
    authMiddleware,
    requireRole("ngo"),
    controller.reassignVolunteer
  );

  router.get(
    "/:id/pickup-otp",
    authMiddleware,
    requireRole("donor"),
    controller.getPickupOtp
  );
  router.post(
    "/:id/pickup-otp/regenerate",
    authMiddleware,
    requireRole("donor"),
    controller.regeneratePickupOtp
  );

  router.get(
    "/:id/delivery-otp",
    authMiddleware,
    requireRole("ngo"),
    controller.getDeliveryOtp
  );
  router.post(
    "/:id/delivery-otp/regenerate",
    authMiddleware,
    requireRole("ngo"),
    controller.regenerateDeliveryOtp
  );

  router.post(
    "/:id/verify-pickup",
    authMiddleware,
    requireRole("volunteer"),
    controller.verifyPickup
  );
  router.post(
    "/:id/verify-delivery",
    authMiddleware,
    requireRole("ngo"),
    controller.verifyDelivery
  );

  router.post(
    "/:id/pickup-proof",
    authMiddleware,
    requireRole("volunteer"),
    controller.attachPickupProof
  );
  router.post(
    "/:id/delivery-proof",
    authMiddleware,
    requireRole("volunteer", "ngo"),
    controller.attachDeliveryProof
  );
  router.get("/:id/proof-urls", authMiddleware, controller.getProofReadUrls);

  router.post(
    "/:id/cancel",
    authMiddleware,
    requireRole("ngo", "donor"),
    controller.cancelRescue
  );

  return router;
}

export const pickupRouter = createPickupRouter();
