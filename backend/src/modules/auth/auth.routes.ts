import { Router, type RequestHandler } from "express";
import { verifyCognitoToken } from "../../middleware/auth.middleware.js";
import { authController, createAuthController } from "./auth.controller.js";

export interface AuthRoutesDependencies {
  verifyTokenMiddleware?: RequestHandler;
  controller?: ReturnType<typeof createAuthController>;
}

export function createAuthRouter(deps: AuthRoutesDependencies = {}): Router {
  const router = Router();
  const verifyTokenMiddleware =
    deps.verifyTokenMiddleware ?? verifyCognitoToken;
  const controller = deps.controller ?? authController;

  router.get("/me", verifyTokenMiddleware, controller.getCurrentAuthenticatedUser);

  return router;
}

export const authRouter = createAuthRouter();
