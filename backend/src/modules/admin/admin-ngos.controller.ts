import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createNgoService, ngoService } from "../ngos/ngo.service.js";
import {
  adminListNgosQuerySchema,
  ngoIdParamSchema,
  rejectNgoSchema,
} from "../ngos/ngo.validation.js";

export function createAdminNgoController(
  service: ReturnType<typeof createNgoService> = ngoService
) {
  function requireAdminUserId(req: Request): string {
    if (!req.user) {
      throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
    }
    return req.user.id;
  }

  return {
    listNgosForVerification: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        requireAdminUserId(req);
        const query = adminListNgosQuerySchema.parse(req.query);
        const result = await service.listNgosForAdmin(query);
        res.status(200).json(result);
      }
    ),

    getNgoVerificationDetails: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        requireAdminUserId(req);
        const { id } = ngoIdParamSchema.parse(req.params);
        const ngo = await service.getNgoDetailsForAdmin(id);
        res.status(200).json({ ngo });
      }
    ),

    approveNgo: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const adminUserId = requireAdminUserId(req);
        const { id } = ngoIdParamSchema.parse(req.params);
        const ngo = await service.approveNgo({ ngoId: id, adminUserId });
        res.status(200).json({ ngo });
      }
    ),

    rejectNgo: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const adminUserId = requireAdminUserId(req);
        const { id } = ngoIdParamSchema.parse(req.params);
        const { reason } = rejectNgoSchema.parse(req.body);
        const ngo = await service.rejectNgo({
          ngoId: id,
          adminUserId,
          reason,
        });
        res.status(200).json({ ngo });
      }
    ),
  };
}

export const adminNgoController = createAdminNgoController();
