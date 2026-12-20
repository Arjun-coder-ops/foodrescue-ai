import { Router, type RequestHandler } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import {
  createUploadController,
  uploadController,
} from "./upload.controller.js";

export interface UploadRoutesDependencies {
  authMiddleware?: RequestHandler;
  controller?: ReturnType<typeof createUploadController>;
}

export function createUploadRouter(deps: UploadRoutesDependencies = {}): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireAuth();
  const controller = deps.controller ?? uploadController;

  router.post(
    "/presigned-url",
    authMiddleware,
    requireRole("donor"),
    controller.createPresignedUploadUrl
  );

  router.post(
    "/rescue-proof-presigned-url",
    authMiddleware,
    requireRole("volunteer", "ngo"),
    controller.createPresignedRescueProofUploadUrl
  );

  return router;
}

export const uploadRouter = createUploadRouter();
