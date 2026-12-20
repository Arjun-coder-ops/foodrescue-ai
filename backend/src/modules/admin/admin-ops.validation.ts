import { z } from "zod";
import {
  FOOD_CATEGORIES,
  FOOD_TYPES,
  LISTING_STATUSES,
} from "../listings/listing.types.js";
import { RESCUE_STATUSES } from "../pickups/pickup.types.js";

export const adminListingsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    status: z.enum(LISTING_STATUSES).optional(),
    category: z.enum(FOOD_CATEGORIES).optional(),
    foodType: z.enum(FOOD_TYPES).optional(),
  })
  .strict();

export const adminRescuesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    status: z.enum(RESCUE_STATUSES).optional(),
  })
  .strict();

export type AdminListingsQuery = z.infer<typeof adminListingsQuerySchema>;
export type AdminRescuesQuery = z.infer<typeof adminRescuesQuerySchema>;
