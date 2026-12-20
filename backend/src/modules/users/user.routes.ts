import { Router, type RequestHandler } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { createUserController, userController } from "./user.controller.js";

export interface UserRoutesDependencies {
  authMiddleware?: RequestHandler;
  controller?: ReturnType<typeof createUserController>;
}

export function createUserRouter(deps: UserRoutesDependencies = {}): Router {
  const router = Router();
  const authMiddleware = deps.authMiddleware ?? requireAuth();
  const controller = deps.controller ?? userController;

  router.get("/me", authMiddleware, controller.getMyProfile);
  router.patch("/me", authMiddleware, controller.updateMyProfile);

  return router;
}

export const userRouter = createUserRouter();
