import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  defaultAnalyticsService,
  type AnalyticsService,
} from "./analytics.service.js";
import {
  adminOverviewQuerySchema,
  adminTrendsQuerySchema,
  donorAnalyticsQuerySchema,
  ngoAnalyticsQuerySchema,
  trendQuerySchema,
  volunteerAnalyticsQuerySchema,
} from "./analytics.validation.js";

function requireAuthenticatedUserId(req: Request): string {
  if (!req.user) {
    throw new ApiError(401, "Authentication required.", "AUTH_REQUIRED");
  }
  return req.user.id;
}

export function createAnalyticsController(
  service: AnalyticsService = defaultAnalyticsService
) {
  return {
    getPlatformOverview: asyncHandler(
      async (_req: Request, res: Response) => {
        const overview = await service.getPlatformOverview();
        res.status(200).json({
          success: true,
          data: overview,
        });
      }
    ),

    getImpactTrends: asyncHandler(async (req: Request, res: Response) => {
      const query = trendQuerySchema.parse(req.query);
      const { trends, meta } = await service.getImpactTrends(query);
      res.status(200).json({
        success: true,
        data: trends,
        meta,
      });
    }),

    getDonorAnalytics: asyncHandler(async (req: Request, res: Response) => {
      const donorId = requireAuthenticatedUserId(req);
      const query = donorAnalyticsQuerySchema.parse(req.query);
      const { report, meta } = await service.getDonorAnalytics(donorId, query);
      res.status(200).json({
        success: true,
        data: report,
        meta,
      });
    }),

    getNgoAnalytics: asyncHandler(async (req: Request, res: Response) => {
      const ngoUserId = requireAuthenticatedUserId(req);
      const query = ngoAnalyticsQuerySchema.parse(req.query);
      const { report, meta } = await service.getNgoAnalytics(ngoUserId, query);
      res.status(200).json({
        success: true,
        data: report,
        meta,
      });
    }),

    getVolunteerAnalytics: asyncHandler(
      async (req: Request, res: Response) => {
        const volunteerId = requireAuthenticatedUserId(req);
        const query = volunteerAnalyticsQuerySchema.parse(req.query);
        const { report, meta } = await service.getVolunteerAnalytics(
          volunteerId,
          query
        );
        res.status(200).json({
          success: true,
          data: report,
          meta,
        });
      }
    ),

    getAdminOverview: asyncHandler(async (req: Request, res: Response) => {
      const filters = adminOverviewQuerySchema.parse(req.query);
      const { overview, meta } = await service.getAdminOverview(filters);
      res.status(200).json({
        success: true,
        data: overview,
        meta,
      });
    }),

    getAdminTrends: asyncHandler(async (req: Request, res: Response) => {
      const filters = adminTrendsQuerySchema.parse(req.query);
      const { trends, meta } = await service.getAdminTrends(filters);
      res.status(200).json({
        success: true,
        data: trends,
        meta,
      });
    }),
  };
}
