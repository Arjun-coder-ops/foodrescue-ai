import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { adminOpsService, type AdminOpsService } from "./admin-ops.service.js";
import {
  adminListingsQuerySchema,
  adminRescuesQuerySchema,
} from "./admin-ops.validation.js";

export function createAdminOpsController(
  service: AdminOpsService = adminOpsService
) {
  return {
    listOperationalListings: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const query = adminListingsQuerySchema.parse(req.query);
        const { listings, pagination } =
          await service.listOperationalListings(query);
        res.status(200).json({
          success: true,
          data: listings,
          meta: pagination,
        });
      }
    ),

    listOperationalRescues: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const query = adminRescuesQuerySchema.parse(req.query);
        const { rescues, pagination } =
          await service.listOperationalRescues(query);
        res.status(200).json({
          success: true,
          data: rescues,
          meta: pagination,
        });
      }
    ),
  };
}

export type AdminOpsController = ReturnType<typeof createAdminOpsController>;
