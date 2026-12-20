import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createListingService, listingService } from "./listing.service.js";
import {
  createListingSchema,
  listingIdParamSchema,
  listMyListingsQuerySchema,
  updateListingSchema,
} from "./listing.validation.js";

export function createListingController(
  service: ReturnType<typeof createListingService> = listingService
) {
  function requireDonorContext(req: Request): {
    donorId: string;
    cognitoSub: string;
  } {
    if (!req.user || !req.auth) {
      throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
    }
    return {
      donorId: req.user.id,
      cognitoSub: req.auth.cognitoSub,
    };
  }

  return {
    createListing: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { donorId, cognitoSub } = requireDonorContext(req);
        const input = createListingSchema.parse(req.body);
        const listing = await service.createListing({
          donorId,
          cognitoSub,
          input,
        });
        res.status(201).json({ listing });
      }
    ),

    listMyListings: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { donorId } = requireDonorContext(req);
        const query = listMyListingsQuerySchema.parse(req.query);
        const result = await service.listMyListings({ donorId, query });
        res.status(200).json(result);
      }
    ),

    getMyListingById: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { donorId } = requireDonorContext(req);
        const { id } = listingIdParamSchema.parse(req.params);
        const listing = await service.getMyListingById({
          donorId,
          listingId: id,
        });
        res.status(200).json({ listing });
      }
    ),

    getMyListingImageUrls: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { donorId } = requireDonorContext(req);
        const { id } = listingIdParamSchema.parse(req.params);
        const result = await service.getMyListingImageUrls({
          donorId,
          listingId: id,
        });
        res.status(200).json(result);
      }
    ),

    updateMyListing: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { donorId, cognitoSub } = requireDonorContext(req);
        const { id } = listingIdParamSchema.parse(req.params);
        const input = updateListingSchema.parse(req.body);
        const listing = await service.updateMyListing({
          donorId,
          cognitoSub,
          listingId: id,
          input,
        });
        res.status(200).json({ listing });
      }
    ),

    cancelMyListing: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { donorId } = requireDonorContext(req);
        const { id } = listingIdParamSchema.parse(req.params);
        const listing = await service.cancelMyListing({
          donorId,
          listingId: id,
        });
        res.status(200).json({ listing });
      }
    ),
  };
}

export const listingController = createListingController();
