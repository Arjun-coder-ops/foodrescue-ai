import { z } from "zod";
import {
  FOOD_CATEGORIES,
  FOOD_TYPES,
  QUANTITY_UNITS,
} from "../listings/listing.types.js";
import {
  ALLOWED_AUDIO_MIME_TYPES,
  type PresignedAudioUploadRequest,
} from "../uploads/upload.types.js";
import {
  AI_FOOD_SAFETY_VERIFICATION_WARNING,
  type ExtractedFoodDetails,
} from "./ai.types.js";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const ISO_DATETIME_WITH_TZ_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;

export const aiExtractionIdParamSchema = z
  .object({
    id: z.string().regex(OBJECT_ID_REGEX, "Invalid extraction ID format."),
  })
  .strict();

export const transcriptionJobIdParamSchema = z
  .object({
    jobId: z
      .string()
      .regex(OBJECT_ID_REGEX, "Invalid transcription job ID format."),
  })
  .strict();

export function createExtractFoodDetailsBodySchema(maxInputChars: number) {
  return z
    .object({
      text: z
        .string()
        .trim()
        .min(1, "Food description text must not be empty.")
        .max(
          maxInputChars,
          `Food description text must not exceed ${maxInputChars} characters.`
        ),
      context: z
        .string()
        .trim()
        .min(1, "Context must not be empty when provided.")
        .max(500, "Context must not exceed 500 characters.")
        .optional(),
      imageObjectKey: z
        .string()
        .trim()
        .min(1, "Image object key must not be empty when provided.")
        .max(512, "Image object key must not exceed 512 characters.")
        .optional(),
    })
    .strict();
}

export function createPresignedAudioBodySchema(
  maxAudioBytes: number,
  maxDurationSeconds: number
) {
  return z
    .object({
      fileName: z
        .string()
        .trim()
        .min(1, "fileName is required.")
        .max(180, "fileName must not exceed 180 characters."),
      contentType: z.enum(ALLOWED_AUDIO_MIME_TYPES),
      size: z
        .number()
        .int("Audio file size must be an integer byte count.")
        .positive("Audio file size must be greater than zero.")
        .max(
          maxAudioBytes,
          `Audio file size must not exceed ${maxAudioBytes} bytes.`
        ),
      durationSeconds: z
        .number()
        .positive("Audio duration must be positive.")
        .max(
          maxDurationSeconds,
          `Audio duration must not exceed ${maxDurationSeconds} seconds.`
        )
        .optional(),
    })
    .strict() satisfies z.ZodType<
    PresignedAudioUploadRequest & { durationSeconds?: number }
  >;
}

export function createStartTranscriptionBodySchema(
  supportedLanguages: readonly string[],
  maxDurationSeconds: number
) {
  return z
    .object({
      objectKey: z
        .string()
        .trim()
        .min(1, "objectKey is required.")
        .max(512, "objectKey must not exceed 512 characters."),
      languageCode: z
        .string()
        .trim()
        .regex(
          /^[a-z]{2,3}-[A-Z]{2}$/,
          "languageCode must be a valid BCP-47 locale (e.g., en-IN)."
        )
        .refine(
          (value) => supportedLanguages.includes(value),
          `languageCode must be one of the configured supported languages: ${supportedLanguages.join(", ")}.`
        )
        .optional(),
      context: z
        .string()
        .trim()
        .min(1, "Context must not be empty when provided.")
        .max(500, "Context must not exceed 500 characters.")
        .optional(),
      durationSeconds: z
        .number()
        .positive("Audio duration must be positive.")
        .max(
          maxDurationSeconds,
          `Audio duration must not exceed ${maxDurationSeconds} seconds.`
        )
        .optional(),
    })
    .strict();
}

const isoDatetimeNullableSchema = z
  .string()
  .trim()
  .refine(
    (value) =>
      ISO_DATETIME_WITH_TZ_REGEX.test(value) &&
      !Number.isNaN(Date.parse(value)),
    "Timestamp must be a valid ISO-8601 datetime with timezone (e.g., 2026-12-20T14:00:00Z)."
  )
  .nullable();

export const rawBedrockExtractionSchema = z
  .object({
    foodName: z.string().trim().min(1).max(120).nullable(),
    description: z.string().trim().min(1).max(1000).nullable(),
    category: z.enum(FOOD_CATEGORIES).nullable(),
    quantity: z.number().finite().positive().max(100000).nullable(),
    quantityUnit: z.enum(QUANTITY_UNITS).nullable(),
    foodType: z.enum(FOOD_TYPES).default("unknown"),
    preparedAt: isoDatetimeNullableSchema,
    safeUntil: isoDatetimeNullableSchema,
    pickupAddress: z.string().trim().min(1).max(300).nullable(),
    latitude: z.number().finite().min(-90).max(90).nullable(),
    longitude: z.number().finite().min(-180).max(180).nullable(),
    confidence: z.number().finite().min(0).max(1),
    warnings: z.array(z.string().trim().min(1).max(300)).max(20),
    missingFields: z.array(z.string().trim().min(1).max(60)).max(20),
  })
  .strict();

export function parseAndNormalizeModelExtraction(
  rawJson: unknown
): ExtractedFoodDetails {
  const parsed = rawBedrockExtractionSchema.parse(rawJson);

  const warningsSet = new Set<string>(parsed.warnings);
  warningsSet.add(AI_FOOD_SAFETY_VERIFICATION_WARNING);

  let latitude = parsed.latitude;
  let longitude = parsed.longitude;
  if ((latitude === null) !== (longitude === null)) {
    latitude = null;
    longitude = null;
    warningsSet.add(
      "Incomplete coordinates returned by model were cleared; please provide or confirm pickup location coordinates."
    );
  }

  let preparedAt = parsed.preparedAt;
  let safeUntil = parsed.safeUntil;
  if (preparedAt && safeUntil) {
    if (Date.parse(safeUntil) <= Date.parse(preparedAt)) {
      warningsSet.add(
        "Model-extracted safeUntil was not later than preparedAt; please verify and enter both timestamps manually."
      );
      safeUntil = null;
    }
  }

  const missingSet = new Set<string>(parsed.missingFields);
  if (parsed.foodName === null) missingSet.add("foodName");
  if (parsed.category === null) missingSet.add("category");
  if (parsed.quantity === null) missingSet.add("quantity");
  if (parsed.quantityUnit === null) missingSet.add("quantityUnit");
  if (parsed.foodType === "unknown") missingSet.add("foodType");
  if (preparedAt === null) missingSet.add("preparedAt");
  if (safeUntil === null) missingSet.add("safeUntil");
  if (parsed.pickupAddress === null) missingSet.add("pickupAddress");
  if (latitude === null || longitude === null) missingSet.add("coordinates");

  // Remove fields from missingFields if the model actually populated them
  if (parsed.foodName !== null) missingSet.delete("foodName");
  if (parsed.category !== null) missingSet.delete("category");
  if (parsed.quantity !== null) missingSet.delete("quantity");
  if (parsed.quantityUnit !== null) missingSet.delete("quantityUnit");
  if (parsed.foodType !== "unknown") missingSet.delete("foodType");
  if (preparedAt !== null) missingSet.delete("preparedAt");
  if (safeUntil !== null) missingSet.delete("safeUntil");
  if (parsed.pickupAddress !== null) missingSet.delete("pickupAddress");
  if (latitude !== null && longitude !== null) missingSet.delete("coordinates");

  return {
    foodName: parsed.foodName,
    description: parsed.description,
    category: parsed.category,
    quantity: parsed.quantity,
    quantityUnit: parsed.quantityUnit,
    foodType: parsed.foodType,
    preparedAt,
    safeUntil,
    pickupAddress: parsed.pickupAddress,
    latitude,
    longitude,
    confidence: Math.round(parsed.confidence * 1000) / 1000,
    warnings: Array.from(warningsSet),
    missingFields: Array.from(missingSet),
  };
}
