import { z } from "zod";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  type AllowedImageMimeType,
} from "./upload.types.js";

const MIME_EXTENSIONS: Record<AllowedImageMimeType, readonly string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

function getLowercaseExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  if (lastDot <= 0 || lastDot === fileName.length - 1) return "";
  return fileName.slice(lastDot).toLowerCase();
}

export const presignedUploadSchema = z
  .object({
    fileName: z
      .string()
      .trim()
      .min(1, "fileName is required")
      .max(255, "fileName cannot exceed 255 characters")
      .refine(
        (name) =>
          !name.includes("/") &&
          !name.includes("\\") &&
          !name.includes(".."),
        {
          message: "fileName must not contain path traversal characters",
        }
      ),
    contentType: z.enum(ALLOWED_IMAGE_MIME_TYPES, {
      errorMap: () => ({
        message: "contentType must be image/jpeg, image/png, or image/webp",
      }),
    }),
    size: z
      .number()
      .int("size must be an integer byte count")
      .min(1, "size must be greater than 0 bytes")
      .max(
        MAX_IMAGE_SIZE_BYTES,
        `size cannot exceed ${MAX_IMAGE_SIZE_BYTES} bytes (5 MB)`
      ),
  })
  .strict()
  .superRefine((data, ctx) => {
    const ext = getLowercaseExtension(data.fileName);
    const allowedExts = MIME_EXTENSIONS[data.contentType];
    if (!allowedExts.includes(ext)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fileName"],
        message: `fileName extension must match ${data.contentType} (${allowedExts.join(", ")})`,
      });
    }
  });
