import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getHealthReport } from "./health.service.js";

export const getHealth = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const report = await getHealthReport();
    res.status(report.httpStatus).json(report.payload);
  }
);
