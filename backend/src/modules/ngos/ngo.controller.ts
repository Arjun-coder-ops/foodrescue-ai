import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createNgoService, ngoService } from "./ngo.service.js";
import {
  eligibleVolunteersQuerySchema,
  ngoIdParamSchema,
  registerNgoSchema,
  updateNgoProfileSchema,
  verifiedNgoDirectoryQuerySchema,
} from "./ngo.validation.js";

export function createNgoController(
  service: ReturnType<typeof createNgoService> = ngoService
) {
  function requireAuthenticatedUserId(req: Request): string {
    if (!req.user) {
      throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
    }
    return req.user.id;
  }

  return {
    registerNgoProfile: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const userId = requireAuthenticatedUserId(req);
        const input = registerNgoSchema.parse(req.body);
        const ngo = await service.registerNgoProfile({ userId, input });
        res.status(201).json({ ngo });
      }
    ),

    getMyNgoProfile: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const userId = requireAuthenticatedUserId(req);
        const ngo = await service.getMyNgoProfile(userId);
        res.status(200).json({ ngo });
      }
    ),

    updateMyNgoProfile: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const userId = requireAuthenticatedUserId(req);
        const input = updateNgoProfileSchema.parse(req.body);
        const ngo = await service.updateMyNgoProfile({ userId, input });
        res.status(200).json({ ngo });
      }
    ),

    submitForVerification: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const userId = requireAuthenticatedUserId(req);
        const ngo = await service.submitForVerification(userId);
        res.status(200).json({ ngo });
      }
    ),

    listVerifiedNgos: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        requireAuthenticatedUserId(req);
        const query = verifiedNgoDirectoryQuerySchema.parse(req.query);
        const result = await service.listVerifiedNgos(query);
        res.status(200).json(result);
      }
    ),

    getVerifiedNgoById: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        requireAuthenticatedUserId(req);
        const { id } = ngoIdParamSchema.parse(req.params);
        const ngo = await service.getVerifiedNgoById(id);
        res.status(200).json({ ngo });
      }
    ),

    listEligibleVolunteers: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const ngoUserId = requireAuthenticatedUserId(req);
        const query = eligibleVolunteersQuerySchema.parse(req.query);
        const result = await service.listEligibleVolunteers({
          ngoUserId,
          query,
        });
        res.status(200).json(result);
      }
    ),
  };
}

export const ngoController = createNgoController();
