import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  defaultObjectStorageService,
  type ObjectStorageService,
} from "./s3.service.js";
import { presignedUploadSchema } from "./upload.validation.js";

export function createUploadController(
  storageService: ObjectStorageService = defaultObjectStorageService
) {
  return {
    createPresignedUploadUrl: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        if (!req.auth) {
          throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
        }

        const validated = presignedUploadSchema.parse(req.body);
        const result = await storageService.createPresignedUploadUrl({
          cognitoSub: req.auth.cognitoSub,
          request: validated,
        });

        res.status(200).json(result);
      }
    ),

    createPresignedRescueProofUploadUrl: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        if (!req.auth) {
          throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
        }

        const validated = presignedUploadSchema.parse(req.body);
        const result =
          await storageService.createPresignedRescueProofUploadUrl({
            cognitoSub: req.auth.cognitoSub,
            request: validated,
          });

        res.status(200).json(result);
      }
    ),
  };
}

export const uploadController = createUploadController();
