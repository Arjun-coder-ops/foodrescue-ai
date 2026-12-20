import { z } from "zod";
import type { UpdateMyProfileInput } from "./user.types.js";

const PHONE_NUMBER_REGEX = /^[+\d\s().-]{7,25}$/;

export const updateMyProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "fullName must be at least 2 characters")
      .max(120, "fullName cannot exceed 120 characters")
      .optional(),
    phoneNumber: z
      .union([
        z
          .string()
          .trim()
          .regex(PHONE_NUMBER_REGEX, "phoneNumber must be a valid phone number"),
        z.null(),
      ])
      .optional(),
  })
  .strict()
  .refine(
    (data) => data.fullName !== undefined || data.phoneNumber !== undefined,
    {
      message:
        "At least one permitted field (fullName or phoneNumber) must be provided.",
    }
  ) satisfies z.ZodType<UpdateMyProfileInput>;
