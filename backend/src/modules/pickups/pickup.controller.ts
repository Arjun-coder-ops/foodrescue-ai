import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createPickupService, pickupService } from "./pickup.service.js";
import {
  assignVolunteerSchema,
  attachProofSchema,
  cancelRescueSchema,
  listRescuesQuerySchema,
  reassignVolunteerSchema,
  rescueIdParamSchema,
  verifyOtpSchema,
} from "./pickup.validation.js";

export function createPickupController(
  service: ReturnType<typeof createPickupService> = pickupService
) {
  function requireActor(req: Request): { userId: string; cognitoSub: string } {
    if (!req.user || !req.auth) {
      throw new ApiError(401, "Authentication is required.", "AUTH_REQUIRED");
    }
    return { userId: req.user.id, cognitoSub: req.auth.cognitoSub };
  }

  return {
    assignVolunteer: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { offerId, volunteerId } = assignVolunteerSchema.parse(req.body);
        const result = await service.assignVolunteer({
          ngoUserId: userId,
          offerId,
          volunteerId,
        });
        res.status(201).json(result);
      }
    ),

    reassignVolunteer: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const { volunteerId } = reassignVolunteerSchema.parse(req.body);
        const result = await service.reassignVolunteer({
          ngoUserId: userId,
          rescueId: id,
          volunteerId,
        });
        res.status(200).json(result);
      }
    ),

    listNgoRescues: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const query = listRescuesQuerySchema.parse(req.query);
        const result = await service.listNgoRescues({
          ngoUserId: userId,
          query,
        });
        res.status(200).json(result);
      }
    ),

    listVolunteerRescues: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const query = listRescuesQuerySchema.parse(req.query);
        const result = await service.listVolunteerRescues({
          volunteerId: userId,
          query,
        });
        res.status(200).json(result);
      }
    ),

    listDonorRescues: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const query = listRescuesQuerySchema.parse(req.query);
        const result = await service.listDonorRescues({
          donorId: userId,
          query,
        });
        res.status(200).json(result);
      }
    ),

    getRescueDetails: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const result = await service.getRescueDetailsForParticipant({
          actorId: userId,
          rescueId: id,
        });
        res.status(200).json(result);
      }
    ),

    getPickupOtp: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const result = await service.getPickupOtpForDonor({
          donorId: userId,
          rescueId: id,
        });
        res.status(200).json(result);
      }
    ),

    regeneratePickupOtp: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const result = await service.regeneratePickupOtpForDonor({
          donorId: userId,
          rescueId: id,
        });
        res.status(200).json(result);
      }
    ),

    getDeliveryOtp: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const result = await service.getDeliveryOtpForNgo({
          ngoUserId: userId,
          rescueId: id,
        });
        res.status(200).json(result);
      }
    ),

    regenerateDeliveryOtp: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const result = await service.regenerateDeliveryOtpForNgo({
          ngoUserId: userId,
          rescueId: id,
        });
        res.status(200).json(result);
      }
    ),

    verifyPickup: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const { otp } = verifyOtpSchema.parse(req.body);
        const result = await service.verifyPickupOtp({
          volunteerId: userId,
          rescueId: id,
          otp,
        });
        res.status(200).json(result);
      }
    ),

    verifyDelivery: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const { otp } = verifyOtpSchema.parse(req.body);
        const result = await service.verifyDeliveryOtp({
          ngoUserId: userId,
          rescueId: id,
          otp,
        });
        res.status(200).json(result);
      }
    ),

    attachPickupProof: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId, cognitoSub } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const { objectKey } = attachProofSchema.parse(req.body);
        const result = await service.attachPickupProof({
          volunteerId: userId,
          cognitoSub,
          rescueId: id,
          objectKey,
        });
        res.status(200).json(result);
      }
    ),

    attachDeliveryProof: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId, cognitoSub } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const { objectKey } = attachProofSchema.parse(req.body);
        const result = await service.attachDeliveryProof({
          actorId: userId,
          cognitoSub,
          rescueId: id,
          objectKey,
        });
        res.status(200).json(result);
      }
    ),

    getProofReadUrls: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const result = await service.getProofReadUrls({
          actorId: userId,
          rescueId: id,
        });
        res.status(200).json(result);
      }
    ),

    cancelRescue: asyncHandler(
      async (req: Request, res: Response): Promise<void> => {
        const { userId } = requireActor(req);
        const { id } = rescueIdParamSchema.parse(req.params);
        const { reason } = cancelRescueSchema.parse(req.body);
        const result = await service.cancelRescue({
          actorId: userId,
          rescueId: id,
          reason,
        });
        res.status(200).json(result);
      }
    ),
  };
}

export const pickupController = createPickupController();
