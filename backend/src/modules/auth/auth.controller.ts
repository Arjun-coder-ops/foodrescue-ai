import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createUserService, userService } from "../users/user.service.js";

export function createAuthController(
  service: ReturnType<typeof createUserService> = userService
) {
  return {
    getCurrentAuthenticatedUser: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        if (!req.auth) {
          throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
        }

        const user = await service.syncUserFromCognito(req.auth);
        req.user = user;

        res.status(200).json({ user });
      }
    ),
  };
}

export const authController = createAuthController();
