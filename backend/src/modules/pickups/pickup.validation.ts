import { z } from "zod";
import { RESCUE_STATUSES } from "./pickup.types.js";

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const rescueIdParamSchema = z.object({
  id: z.string().trim().regex(objectIdRegex, "Invalid rescue ID format"),
});

export const assignVolunteerSchema = z
  .object({
    offerId: z
      .string()
      .trim()
      .regex(objectIdRegex, "Invalid offerId format"),
    volunteerId: z
      .string()
      .trim()
      .regex(objectIdRegex, "Invalid volunteerId format"),
  })
  .strict();

export const reassignVolunteerSchema = z
  .object({
    volunteerId: z
      .string()
      .trim()
      .regex(objectIdRegex, "Invalid volunteerId format"),
  })
  .strict();

export const verifyOtpSchema = z
  .object({
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "OTP must be a 6-digit numeric code"),
  })
  .strict();

export const attachProofSchema = z
  .object({
    objectKey: z
      .string()
      .trim()
      .min(1, "objectKey is required")
      .max(512, "objectKey exceeds maximum length"),
  })
  .strict();

export const cancelRescueSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(5, "Cancellation reason must be at least 5 characters")
      .max(1000, "Cancellation reason cannot exceed 1000 characters"),
  })
  .strict();

export const listRescuesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    status: z.enum(RESCUE_STATUSES).optional(),
  })
  .strict();

export type AssignVolunteerInput = z.infer<typeof assignVolunteerSchema>;
export type ReassignVolunteerInput = z.infer<typeof reassignVolunteerSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type AttachProofInput = z.infer<typeof attachProofSchema>;
export type CancelRescueInput = z.infer<typeof cancelRescueSchema>;
export type ListRescuesQuery = z.infer<typeof listRescuesQuerySchema>;
