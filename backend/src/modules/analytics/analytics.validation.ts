import { z } from "zod";
import { FOOD_CATEGORIES, FOOD_TYPES } from "../listings/listing.types.js";
import { RESCUE_STATUSES } from "../pickups/pickup.types.js";
import { ANALYTICS_INTERVALS } from "./analytics.types.js";

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;

function parseUtcDateBoundary(
  raw: string,
  boundary: "start" | "end"
): Date | null {
  const trimmed = raw.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const suffix =
      boundary === "start" ? "T00:00:00.000Z" : "T23:59:59.999Z";
    const parsed = new Date(`${trimmed}${suffix}`);
    if (
      Number.isNaN(parsed.getTime()) ||
      !parsed.toISOString().startsWith(trimmed)
    ) {
      return null;
    }
    return parsed;
  }

  if (ISO_DATETIME_REGEX.test(trimmed)) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  return null;
}

function createDateBoundarySchema(boundary: "start" | "end") {
  return z
    .string()
    .trim()
    .min(1)
    .transform((value, ctx) => {
      const parsed = parseUtcDateBoundary(value, boundary);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Date must be YYYY-MM-DD or an ISO-8601 UTC/offset datetime (e.g., 2026-12-20 or 2026-12-20T00:00:00Z).",
        });
        return z.NEVER;
      }
      return parsed;
    })
    .optional();
}

function validateDateRange(
  data: { startDate?: Date; endDate?: Date },
  ctx: z.RefinementCtx
): void {
  if (data.startDate && data.endDate && data.startDate > data.endDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["startDate"],
      message: "startDate must be earlier than or equal to endDate.",
    });
  }
}

const paginationFields = {
  page: z.coerce
    .number()
    .int("page must be an integer")
    .min(1, "page must be at least 1")
    .default(1),
  limit: z.coerce
    .number()
    .int("limit must be an integer")
    .min(1, "limit must be at least 1")
    .max(50, "limit cannot exceed 50")
    .default(10),
};

export const trendQuerySchema = z
  .object({
    interval: z.enum(ANALYTICS_INTERVALS).default("daily"),
    startDate: createDateBoundarySchema("start"),
    endDate: createDateBoundarySchema("end"),
  })
  .strict()
  .superRefine(validateDateRange);

export const donorAnalyticsQuerySchema = z
  .object({
    interval: z.enum(ANALYTICS_INTERVALS).default("daily"),
    startDate: createDateBoundarySchema("start"),
    endDate: createDateBoundarySchema("end"),
    ...paginationFields,
  })
  .strict()
  .superRefine(validateDateRange);

export const ngoAnalyticsQuerySchema = z
  .object({
    interval: z.enum(ANALYTICS_INTERVALS).default("daily"),
    startDate: createDateBoundarySchema("start"),
    endDate: createDateBoundarySchema("end"),
    ...paginationFields,
  })
  .strict()
  .superRefine(validateDateRange);

export const volunteerAnalyticsQuerySchema = z
  .object({
    ...paginationFields,
  })
  .strict();

const adminFilterBaseFields = {
  startDate: createDateBoundarySchema("start"),
  endDate: createDateBoundarySchema("end"),
  status: z.enum(RESCUE_STATUSES).optional(),
  category: z.enum(FOOD_CATEGORIES).optional(),
  foodType: z.enum(FOOD_TYPES).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  district: z.string().trim().min(1).max(100).optional(),
};

export const adminOverviewQuerySchema = z
  .object({
    ...adminFilterBaseFields,
  })
  .strict()
  .superRefine(validateDateRange);

export const adminTrendsQuerySchema = z
  .object({
    interval: z.enum(ANALYTICS_INTERVALS).default("daily"),
    ...adminFilterBaseFields,
  })
  .strict()
  .superRefine(validateDateRange);
