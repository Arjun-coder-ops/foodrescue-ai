import { z } from "zod";
import { MAX_IMAGES_PER_LISTING } from "../uploads/upload.types.js";
import {
  FOOD_CATEGORIES,
  FOOD_TYPES,
  LISTING_STATUSES,
  QUANTITY_UNITS,
} from "./listing.types.js";

const isoDateStringSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Must be a valid ISO-8601 date-time string",
  })
  .transform((val) => new Date(val));

export const geoPointSchema = z
  .object({
    type: z.literal("Point"),
    coordinates: z.tuple([
      z
        .number()
        .finite()
        .min(-180, "Longitude must be between -180 and 180")
        .max(180, "Longitude must be between -180 and 180"),
      z
        .number()
        .finite()
        .min(-90, "Latitude must be between -90 and 90")
        .max(90, "Latitude must be between -90 and 90"),
    ]),
  })
  .strict();

const imageObjectKeysSchema = z
  .array(z.string().trim().min(1, "Image objectKey cannot be empty").max(512))
  .max(
    MAX_IMAGES_PER_LISTING,
    `A maximum of ${MAX_IMAGES_PER_LISTING} images is allowed per listing`
  )
  .refine((keys) => new Set(keys).size === keys.length, {
    message: "Duplicate image object keys are not allowed",
  });

export const createListingSchema = z
  .object({
    foodName: z
      .string()
      .trim()
      .min(2, "foodName must be at least 2 characters")
      .max(120, "foodName cannot exceed 120 characters"),
    description: z
      .union([
        z
          .string()
          .trim()
          .max(1000, "description cannot exceed 1000 characters"),
        z.null(),
      ])
      .optional(),
    category: z.enum(FOOD_CATEGORIES),
    quantity: z
      .number()
      .finite()
      .positive("quantity must be greater than 0")
      .max(100_000, "quantity exceeds realistic upper limit"),
    quantityUnit: z.enum(QUANTITY_UNITS),
    foodType: z.enum(FOOD_TYPES).default("unknown"),
    preparedAt: isoDateStringSchema,
    safeUntil: isoDateStringSchema,
    pickupAddress: z
      .string()
      .trim()
      .min(5, "pickupAddress must be at least 5 characters")
      .max(300, "pickupAddress cannot exceed 300 characters"),
    location: geoPointSchema,
    imageObjectKeys: imageObjectKeysSchema.default([]),
  })
  .strict()
  .superRefine((data, ctx) => {
    const nowMs = Date.now();
    if (data.safeUntil.getTime() <= data.preparedAt.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["safeUntil"],
        message: "safeUntil must be later than preparedAt",
      });
    }
    if (data.safeUntil.getTime() <= nowMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["safeUntil"],
        message: "safeUntil cannot be in the past",
      });
    }
  });

export const updateListingSchema = z
  .object({
    foodName: z
      .string()
      .trim()
      .min(2, "foodName must be at least 2 characters")
      .max(120, "foodName cannot exceed 120 characters")
      .optional(),
    description: z
      .union([
        z
          .string()
          .trim()
          .max(1000, "description cannot exceed 1000 characters"),
        z.null(),
      ])
      .optional(),
    category: z.enum(FOOD_CATEGORIES).optional(),
    quantity: z
      .number()
      .finite()
      .positive("quantity must be greater than 0")
      .max(100_000, "quantity exceeds realistic upper limit")
      .optional(),
    quantityUnit: z.enum(QUANTITY_UNITS).optional(),
    foodType: z.enum(FOOD_TYPES).optional(),
    preparedAt: isoDateStringSchema.optional(),
    safeUntil: isoDateStringSchema.optional(),
    pickupAddress: z
      .string()
      .trim()
      .min(5, "pickupAddress must be at least 5 characters")
      .max(300, "pickupAddress cannot exceed 300 characters")
      .optional(),
    location: geoPointSchema.optional(),
    imageObjectKeys: imageObjectKeysSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one editable listing field must be provided",
  });

export const listMyListingsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    status: z.enum(LISTING_STATUSES).optional(),
  })
  .strict();

export const listingIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{24}$/, "Invalid listing ID format"),
});

export type CreateListingInput = z.infer<typeof createListingSchema>;
export type UpdateListingInput = z.infer<typeof updateListingSchema>;
export type ListMyListingsQuery = z.infer<typeof listMyListingsQuerySchema>;
