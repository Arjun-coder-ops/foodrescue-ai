import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createMatchingService, matchingService } from "./matching.service.js";
import {
  generateMatchSchema,
  matchListingIdParamSchema,
  ngoOffersQuerySchema,
  offerIdParamSchema,
} from "./matching.validation.js";

export function createMatchingController(
  service: ReturnType<typeof createMatchingService> = matchingService
) {
  function requireUserId(req: Request): string {
    if (!req.user) {
      throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
    }
    return req.user.id;
  }

  return {
    generateMatches: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const donorId = requireUserId(req);
        const { id } = matchListingIdParamSchema.parse(req.params);

        const bodyObj =
          req.body && typeof req.body === "object" && !Array.isArray(req.body)
            ? (req.body as Record<string, unknown>)
            : {};

        const rawInput = {
          ...bodyObj,
          ...(req.query.radiusKm !== undefined
            ? { radiusKm: req.query.radiusKm }
            : {}),
        };

        const { radiusKm } = generateMatchSchema.parse(rawInput);

        const result = await service.generateMatchesForListing({
          donorId,
          listingId: id,
          radiusKm,
        });

        res.status(200).json(result);
      }
    ),

    getOffersForListing: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const donorId = requireUserId(req);
        const { id } = matchListingIdParamSchema.parse(req.params);
        const result = await service.getOffersForDonorListing({
          donorId,
          listingId: id,
        });
        res.status(200).json(result);
      }
    ),

    getOffersForNgo: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const userId = requireUserId(req);
        const query = ngoOffersQuerySchema.parse(req.query);
        const result = await service.getOffersForNgo({ userId, query });
        res.status(200).json(result);
      }
    ),

    getOfferByIdForNgo: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const userId = requireUserId(req);
        const { offerId } = offerIdParamSchema.parse(req.params);
        const result = await service.getOfferByIdForNgo({ userId, offerId });
        res.status(200).json(result);
      }
    ),

    acceptOffer: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const userId = requireUserId(req);
        const { offerId } = offerIdParamSchema.parse(req.params);
        const result = await service.acceptOffer({ userId, offerId });
        res.status(200).json(result);
      }
    ),

    rejectOffer: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const userId = requireUserId(req);
        const { offerId } = offerIdParamSchema.parse(req.params);
        const result = await service.rejectOffer({ userId, offerId });
        res.status(200).json(result);
      }
    ),
  };
}

export const matchingController = createMatchingController();
