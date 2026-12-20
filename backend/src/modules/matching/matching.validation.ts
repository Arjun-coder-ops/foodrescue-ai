import { z } from "zod";
import { MATCHING_CONFIG } from "./matching.types.js";

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const matchListingIdParamSchema = z.object({
  id: z.string().trim().regex(objectIdRegex, "Invalid listing ID format"),
});

export const offerIdParamSchema = z.object({
  offerId: z.string().trim().regex(objectIdRegex, "Invalid offer ID format"),
});

export const generateMatchSchema = z
  .object({
    radiusKm: z.coerce
      .number()
      .finite()
      .positive("radiusKm must be greater than 0")
      .max(
        MATCHING_CONFIG.MAX_RADIUS_KM,
        `radiusKm cannot exceed ${MATCHING_CONFIG.MAX_RADIUS_KM} km`
      )
      .optional(),
  })
  .strict();

export const NGO_VISIBLE_OFFER_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "expired",
  "cancelled",
] as const;

export const ngoOffersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    status: z.enum(NGO_VISIBLE_OFFER_STATUSES).default("pending"),
  })
  .strict();

export type GenerateMatchInput = z.infer<typeof generateMatchSchema>;
export type NgoOffersQuery = z.infer<typeof ngoOffersQuerySchema>;
