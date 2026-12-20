import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createUserService, userService } from "./user.service.js";
import { updateMyProfileSchema } from "./user.validation.js";

export function createUserController(
  service: ReturnType<typeof createUserService> = userService
) {
  return {
    getMyProfile: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        if (!req.user) {
          throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
        }
        res.status(200).json({ user: req.user });
      }
    ),

    updateMyProfile: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        if (!req.user) {
          throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
        }

        const validatedInput = updateMyProfileSchema.parse(req.body);
        const updatedUser = await service.updateMyProfile(
          req.user.cognitoSub,
          validatedInput
        );

        res.status(200).json({ user: updatedUser });
      }
    ),
  };
}

export const userController = createUserController();
