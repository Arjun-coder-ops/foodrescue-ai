import { z } from "zod";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const notificationIdParamSchema = z
  .object({
    notificationId: z
      .string()
      .regex(OBJECT_ID_REGEX, "Invalid notification ID format."),
  })
  .strict();

export const listNotificationsQuerySchema = z
  .object({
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
      .default(20),
    unreadOnly: z
      .enum(["true", "false"])
      .optional()
      .transform((value) => value === "true"),
  })
  .strict();
