import { z } from "zod";
import { geoPointSchema } from "../listings/listing.validation.js";
import {
  NGO_ACCEPTED_FOOD_TYPES,
  NGO_PROFILE_VERIFICATION_STATUSES,
  OPERATING_DAYS,
} from "./ngo.types.js";

const PHONE_REGEX = /^[+\d\s().-]{7,25}$/;
const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const operatingHoursSchema = z
  .object({
    open: z
      .string()
      .trim()
      .regex(TIME_24H_REGEX, "open time must be in HH:mm 24-hour format"),
    close: z
      .string()
      .trim()
      .regex(TIME_24H_REGEX, "close time must be in HH:mm 24-hour format"),
  })
  .strict();

const acceptedFoodTypesSchema = z
  .array(z.enum(NGO_ACCEPTED_FOOD_TYPES))
  .min(1, "acceptedFoodTypes must include at least one food type")
  .transform((items) => Array.from(new Set(items)));

const operatingDaysSchema = z
  .array(z.enum(OPERATING_DAYS))
  .transform((items) => Array.from(new Set(items)));

const optionalNullableString = (max: number, fieldName: string) =>
  z
    .union([
      z
        .string()
        .trim()
        .max(max, `${fieldName} cannot exceed ${max} characters`)
        .transform((val) => (val.length === 0 ? null : val)),
      z.null(),
    ])
    .optional();

export const registerNgoSchema = z
  .object({
    organizationName: z
      .string()
      .trim()
      .min(2, "organizationName must be at least 2 characters")
      .max(150, "organizationName cannot exceed 150 characters"),
    registrationNumber: optionalNullableString(100, "registrationNumber"),
    description: optionalNullableString(1000, "description"),
    contactPerson: z
      .string()
      .trim()
      .min(2, "contactPerson must be at least 2 characters")
      .max(120, "contactPerson cannot exceed 120 characters"),
    contactPhone: z
      .string()
      .trim()
      .regex(PHONE_REGEX, "contactPhone must be a valid phone number"),
    contactEmail: z
      .union([
        z
          .string()
          .trim()
          .toLowerCase()
          .email("contactEmail must be a valid email address")
          .max(320),
        z.null(),
      ])
      .optional(),
    addressLine: z
      .string()
      .trim()
      .min(3, "addressLine must be at least 3 characters")
      .max(250, "addressLine cannot exceed 250 characters"),
    city: z
      .string()
      .trim()
      .min(2, "city must be at least 2 characters")
      .max(100, "city cannot exceed 100 characters"),
    district: z
      .string()
      .trim()
      .min(2, "district must be at least 2 characters")
      .max(100, "district cannot exceed 100 characters"),
    state: z
      .string()
      .trim()
      .min(2, "state must be at least 2 characters")
      .max(100, "state cannot exceed 100 characters"),
    postalCode: z
      .string()
      .trim()
      .regex(
        INDIAN_PIN_REGEX,
        "postalCode must be a valid 6-digit Indian PIN code"
      ),
    location: geoPointSchema,
    acceptedFoodTypes: acceptedFoodTypesSchema,
    maxMealCapacity: z
      .number()
      .int("maxMealCapacity must be an integer")
      .min(1, "maxMealCapacity must be at least 1")
      .max(100_000, "maxMealCapacity exceeds realistic limit"),
    operatingHours: z.union([operatingHoursSchema, z.null()]).optional(),
    operatingDays: operatingDaysSchema.optional().default([]),
    isCurrentlyAccepting: z.boolean().optional().default(true),
  })
  .strict();

export const updateNgoProfileSchema = z
  .object({
    organizationName: z
      .string()
      .trim()
      .min(2, "organizationName must be at least 2 characters")
      .max(150, "organizationName cannot exceed 150 characters")
      .optional(),
    registrationNumber: optionalNullableString(100, "registrationNumber"),
    description: optionalNullableString(1000, "description"),
    contactPerson: z
      .string()
      .trim()
      .min(2, "contactPerson must be at least 2 characters")
      .max(120, "contactPerson cannot exceed 120 characters")
      .optional(),
    contactPhone: z
      .string()
      .trim()
      .regex(PHONE_REGEX, "contactPhone must be a valid phone number")
      .optional(),
    contactEmail: z
      .union([
        z
          .string()
          .trim()
          .toLowerCase()
          .email("contactEmail must be a valid email address")
          .max(320),
        z.null(),
      ])
      .optional(),
    addressLine: z
      .string()
      .trim()
      .min(3, "addressLine must be at least 3 characters")
      .max(250, "addressLine cannot exceed 250 characters")
      .optional(),
    city: z
      .string()
      .trim()
      .min(2, "city must be at least 2 characters")
      .max(100, "city cannot exceed 100 characters")
      .optional(),
    district: z
      .string()
      .trim()
      .min(2, "district must be at least 2 characters")
      .max(100, "district cannot exceed 100 characters")
      .optional(),
    state: z
      .string()
      .trim()
      .min(2, "state must be at least 2 characters")
      .max(100, "state cannot exceed 100 characters")
      .optional(),
    postalCode: z
      .string()
      .trim()
      .regex(
        INDIAN_PIN_REGEX,
        "postalCode must be a valid 6-digit Indian PIN code"
      )
      .optional(),
    location: geoPointSchema.optional(),
    acceptedFoodTypes: acceptedFoodTypesSchema.optional(),
    maxMealCapacity: z
      .number()
      .int("maxMealCapacity must be an integer")
      .min(1, "maxMealCapacity must be at least 1")
      .max(100_000, "maxMealCapacity exceeds realistic limit")
      .optional(),
    operatingHours: z.union([operatingHoursSchema, z.null()]).optional(),
    operatingDays: operatingDaysSchema.optional(),
    isCurrentlyAccepting: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one editable NGO profile field must be provided",
  });

const booleanQueryParamSchema = z
  .enum(["true", "false"])
  .transform((val) => val === "true");

export const verifiedNgoDirectoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    city: z.string().trim().min(1).max(100).optional(),
    district: z.string().trim().min(1).max(100).optional(),
    foodType: z.enum(NGO_ACCEPTED_FOOD_TYPES).optional(),
    isCurrentlyAccepting: booleanQueryParamSchema.optional(),
    longitude: z.coerce
      .number()
      .finite()
      .min(-180, "longitude must be between -180 and 180")
      .max(180, "longitude must be between -180 and 180")
      .optional(),
    latitude: z.coerce
      .number()
      .finite()
      .min(-90, "latitude must be between -90 and 90")
      .max(90, "latitude must be between -90 and 90")
      .optional(),
    radiusKm: z.coerce
      .number()
      .finite()
      .positive("radiusKm must be greater than 0")
      .max(200, "radiusKm cannot exceed 200 km")
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasLng = data.longitude !== undefined;
    const hasLat = data.latitude !== undefined;
    const hasRadius = data.radiusKm !== undefined;

    if (hasLng !== hasLat || (hasRadius && (!hasLng || !hasLat))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["longitude"],
        message:
          "longitude and latitude must both be provided for proximity filtering",
      });
    }
  });

export const adminListNgosQuerySchema = z
  .object({
    status: z.enum(NGO_PROFILE_VERIFICATION_STATUSES).default("pending"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const rejectNgoSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(10, "Rejection reason must be at least 10 characters")
      .max(1000, "Rejection reason cannot exceed 1000 characters"),
  })
  .strict();

export const ngoIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{24}$/, "Invalid NGO ID format"),
});

export const eligibleVolunteersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type EligibleVolunteersQuery = z.infer<
  typeof eligibleVolunteersQuerySchema
>;

export type RegisterNgoInput = z.infer<typeof registerNgoSchema>;
export type UpdateNgoProfileInput = z.infer<typeof updateNgoProfileSchema>;
export type VerifiedNgoDirectoryQuery = z.infer<
  typeof verifiedNgoDirectoryQuerySchema
>;
export type AdminListNgosQuery = z.infer<typeof adminListNgosQuerySchema>;
export type RejectNgoInput = z.infer<typeof rejectNgoSchema>;
