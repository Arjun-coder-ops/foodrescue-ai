import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const optionalTrimmedString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

const rawEnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    FRONTEND_URL: z
      .string()
      .trim()
      .min(1, "FRONTEND_URL must not be empty")
      .default("http://localhost:5173"),
    MONGODB_URI: optionalTrimmedString.refine(
      (value) =>
        value === undefined ||
        value.startsWith("mongodb://") ||
        value.startsWith("mongodb+srv://"),
      {
        message: "MONGODB_URI must start with mongodb:// or mongodb+srv://",
      }
    ),
    AWS_REGION: optionalTrimmedString.refine(
      (value) =>
        value === undefined || /^[a-z]{2}(-[a-z]+)+-\d+$/.test(value),
      {
        message: "AWS_REGION must be a valid AWS region (e.g., ap-south-1)",
      }
    ),
    COGNITO_USER_POOL_ID: optionalTrimmedString.refine(
      (value) =>
        value === undefined ||
        /^[a-z]{2}(-[a-z]+)+-\d+_[A-Za-z0-9]+$/.test(value),
      {
        message:
          "COGNITO_USER_POOL_ID must match <region>_<poolId> (e.g., ap-south-1_AbCdEf123)",
      }
    ),
    COGNITO_CLIENT_ID: optionalTrimmedString.refine(
      (value) => value === undefined || /^[A-Za-z0-9]{10,128}$/.test(value),
      {
        message:
          "COGNITO_CLIENT_ID must be an alphanumeric Cognito app client ID",
      }
    ),
    S3_BUCKET_NAME: optionalTrimmedString.refine(
      (value) =>
        value === undefined ||
        (/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(value) &&
          !value.includes("..")),
      {
        message:
          "S3_BUCKET_NAME must be a valid S3 bucket name (3-63 lowercase chars, numbers, dots, hyphens)",
      }
    ),
    ESCALATION_POLL_INTERVAL_MS: z.coerce
      .number()
      .int("ESCALATION_POLL_INTERVAL_MS must be an integer")
      .min(1000, "ESCALATION_POLL_INTERVAL_MS must be at least 1000 ms")
      .max(300000, "ESCALATION_POLL_INTERVAL_MS cannot exceed 300000 ms")
      .default(15000),
    OTP_HMAC_SECRET: optionalTrimmedString.refine(
      (value) => value === undefined || value.length >= 32,
      {
        message: "OTP_HMAC_SECRET must be at least 32 characters when configured",
      }
    ),
    OTP_EXPIRY_MINUTES: z.coerce
      .number()
      .int("OTP_EXPIRY_MINUTES must be an integer")
      .min(1, "OTP_EXPIRY_MINUTES must be at least 1")
      .max(60, "OTP_EXPIRY_MINUTES cannot exceed 60")
      .default(10),
    OTP_MAX_ATTEMPTS: z.coerce
      .number()
      .int("OTP_MAX_ATTEMPTS must be an integer")
      .min(1, "OTP_MAX_ATTEMPTS must be at least 1")
      .max(10, "OTP_MAX_ATTEMPTS cannot exceed 10")
      .default(5),
    OTP_REGENERATION_COOLDOWN_SECONDS: z.coerce
      .number()
      .int("OTP_REGENERATION_COOLDOWN_SECONDS must be an integer")
      .min(0, "OTP_REGENERATION_COOLDOWN_SECONDS cannot be negative")
      .max(300, "OTP_REGENERATION_COOLDOWN_SECONDS cannot exceed 300")
      .default(30),
    BEDROCK_MODEL_ID: optionalTrimmedString.refine(
      (value) => value === undefined || value.length >= 3,
      {
        message: "BEDROCK_MODEL_ID must be at least 3 characters when configured",
      }
    ),
    BEDROCK_ENABLE_IMAGE_INPUT: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    BEDROCK_REQUEST_TIMEOUT_MS: z.coerce
      .number()
      .int("BEDROCK_REQUEST_TIMEOUT_MS must be an integer")
      .min(1000, "BEDROCK_REQUEST_TIMEOUT_MS must be at least 1000 ms")
      .max(60000, "BEDROCK_REQUEST_TIMEOUT_MS cannot exceed 60000 ms")
      .default(15000),
    BEDROCK_MAX_INPUT_CHARS: z.coerce
      .number()
      .int("BEDROCK_MAX_INPUT_CHARS must be an integer")
      .min(100, "BEDROCK_MAX_INPUT_CHARS must be at least 100")
      .max(20000, "BEDROCK_MAX_INPUT_CHARS cannot exceed 20000")
      .default(4000),
    TRANSCRIBE_LANGUAGE_CODE: z
      .string()
      .trim()
      .regex(
        /^[a-z]{2,3}-[A-Z]{2}$/,
        "TRANSCRIBE_LANGUAGE_CODE must be a valid BCP-47 locale (e.g., en-IN)"
      )
      .default("en-IN"),
    TRANSCRIBE_SUPPORTED_LANGUAGES: z
      .string()
      .trim()
      .min(1, "TRANSCRIBE_SUPPORTED_LANGUAGES must not be empty")
      .default("en-IN,en-US,hi-IN"),
    TRANSCRIBE_MAX_AUDIO_BYTES: z.coerce
      .number()
      .int("TRANSCRIBE_MAX_AUDIO_BYTES must be an integer")
      .min(1024, "TRANSCRIBE_MAX_AUDIO_BYTES must be at least 1024 bytes")
      .max(10 * 1024 * 1024, "TRANSCRIBE_MAX_AUDIO_BYTES cannot exceed 10 MB")
      .default(5 * 1024 * 1024),
    TRANSCRIBE_MAX_DURATION_SECONDS: z.coerce
      .number()
      .int("TRANSCRIBE_MAX_DURATION_SECONDS must be an integer")
      .min(5, "TRANSCRIBE_MAX_DURATION_SECONDS must be at least 5 seconds")
      .max(300, "TRANSCRIBE_MAX_DURATION_SECONDS cannot exceed 300 seconds")
      .default(120),
    TRANSCRIBE_TIMEOUT_SECONDS: z.coerce
      .number()
      .int("TRANSCRIBE_TIMEOUT_SECONDS must be an integer")
      .min(30, "TRANSCRIBE_TIMEOUT_SECONDS must be at least 30 seconds")
      .max(900, "TRANSCRIBE_TIMEOUT_SECONDS cannot exceed 900 seconds")
      .default(300),
    TRANSCRIBE_DELETE_AUDIO_AFTER_PROCESSING: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
    AI_RATE_LIMIT_MAX_REQUESTS: z.coerce
      .number()
      .int("AI_RATE_LIMIT_MAX_REQUESTS must be an integer")
      .min(1, "AI_RATE_LIMIT_MAX_REQUESTS must be at least 1")
      .max(1000, "AI_RATE_LIMIT_MAX_REQUESTS cannot exceed 1000")
      .default(20),
    AI_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int("AI_RATE_LIMIT_WINDOW_MS must be an integer")
      .min(1000, "AI_RATE_LIMIT_WINDOW_MS must be at least 1000 ms")
      .max(3600000, "AI_RATE_LIMIT_WINDOW_MS cannot exceed 3600000 ms")
      .default(60000),
  })
  .superRefine((data, ctx) => {
    if (
      data.AWS_REGION &&
      data.COGNITO_USER_POOL_ID &&
      !data.COGNITO_USER_POOL_ID.startsWith(`${data.AWS_REGION}_`)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["COGNITO_USER_POOL_ID"],
        message: "COGNITO_USER_POOL_ID region prefix must match AWS_REGION",
      });
    }
  });

function parseAllowedOrigins(rawFrontendUrl: string): string[] {
  const origins = rawFrontendUrl
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (origins.length === 0) {
    throw new Error("FRONTEND_URL must include at least one valid origin");
  }

  for (const origin of origins) {
    try {
      const parsed = new URL(origin);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error(`Unsupported protocol for FRONTEND_URL origin: ${origin}`);
      }
    } catch {
      throw new Error(`Invalid URL in FRONTEND_URL: ${origin}`);
    }
  }

  return origins;
}

function parseSupportedLanguages(raw: string): string[] {
  const langs = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  if (langs.length === 0) {
    throw new Error(
      "TRANSCRIBE_SUPPORTED_LANGUAGES must include at least one language code"
    );
  }

  for (const lang of langs) {
    if (!/^[a-z]{2,3}-[A-Z]{2}$/.test(lang)) {
      throw new Error(
        `Invalid language code in TRANSCRIBE_SUPPORTED_LANGUAGES: ${lang}`
      );
    }
  }

  return langs;
}

export interface CognitoEnvConfig {
  readonly region: string | undefined;
  readonly userPoolId: string | undefined;
  readonly clientId: string | undefined;
  readonly isConfigured: boolean;
}

export interface S3EnvConfig {
  readonly region: string | undefined;
  readonly bucketName: string | undefined;
  readonly isConfigured: boolean;
}

export interface EscalationEnvConfig {
  readonly pollIntervalMs: number;
}

export interface OtpEnvConfig {
  readonly hmacSecret: string | undefined;
  readonly expiryMinutes: number;
  readonly maxAttempts: number;
  readonly regenerationCooldownSeconds: number;
  readonly isConfigured: boolean;
}

export interface AiEnvConfig {
  readonly region: string | undefined;
  readonly bedrockModelId: string | undefined;
  readonly enableImageInput: boolean;
  readonly bedrockRequestTimeoutMs: number;
  readonly maxInputChars: number;
  readonly transcribeLanguageCode: string;
  readonly supportedLanguages: readonly string[];
  readonly maxAudioBytes: number;
  readonly maxAudioDurationSeconds: number;
  readonly transcribeTimeoutSeconds: number;
  readonly deleteAudioAfterProcessing: boolean;
  readonly rateLimitMaxRequests: number;
  readonly rateLimitWindowMs: number;
  readonly isBedrockConfigured: boolean;
  readonly isTranscribeConfigured: boolean;
}

export interface AppEnv {
  readonly nodeEnv: "development" | "test" | "production";
  readonly port: number;
  readonly frontendOrigins: readonly string[];
  readonly mongodbUri: string | undefined;
  readonly cognito: CognitoEnvConfig;
  readonly s3: S3EnvConfig;
  readonly escalation: EscalationEnvConfig;
  readonly otp: OtpEnvConfig;
  readonly ai: AiEnvConfig;
  readonly isProduction: boolean;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = rawEnvSchema.safeParse(source);

  if (!parsed.success) {
    const formattedIssues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Environment validation failed: ${formattedIssues}`);
  }

  const frontendOrigins = parseAllowedOrigins(parsed.data.FRONTEND_URL);

  return {
    nodeEnv: parsed.data.NODE_ENV,
    port: parsed.data.PORT,
    frontendOrigins,
    mongodbUri: parsed.data.MONGODB_URI,
    cognito: {
      region: parsed.data.AWS_REGION,
      userPoolId: parsed.data.COGNITO_USER_POOL_ID,
      clientId: parsed.data.COGNITO_CLIENT_ID,
      isConfigured: Boolean(
        parsed.data.AWS_REGION &&
          parsed.data.COGNITO_USER_POOL_ID &&
          parsed.data.COGNITO_CLIENT_ID
      ),
    },
    s3: {
      region: parsed.data.AWS_REGION,
      bucketName: parsed.data.S3_BUCKET_NAME,
      isConfigured: Boolean(
        parsed.data.AWS_REGION && parsed.data.S3_BUCKET_NAME
      ),
    },
    escalation: {
      pollIntervalMs: parsed.data.ESCALATION_POLL_INTERVAL_MS,
    },
    otp: {
      hmacSecret: parsed.data.OTP_HMAC_SECRET,
      expiryMinutes: parsed.data.OTP_EXPIRY_MINUTES,
      maxAttempts: parsed.data.OTP_MAX_ATTEMPTS,
      regenerationCooldownSeconds:
        parsed.data.OTP_REGENERATION_COOLDOWN_SECONDS,
      isConfigured: Boolean(parsed.data.OTP_HMAC_SECRET),
    },
    ai: (() => {
      const supportedLanguages = parseSupportedLanguages(
        parsed.data.TRANSCRIBE_SUPPORTED_LANGUAGES
      );
      if (!supportedLanguages.includes(parsed.data.TRANSCRIBE_LANGUAGE_CODE)) {
        supportedLanguages.unshift(parsed.data.TRANSCRIBE_LANGUAGE_CODE);
      }
      return {
        region: parsed.data.AWS_REGION,
        bedrockModelId: parsed.data.BEDROCK_MODEL_ID,
        enableImageInput: parsed.data.BEDROCK_ENABLE_IMAGE_INPUT,
        bedrockRequestTimeoutMs: parsed.data.BEDROCK_REQUEST_TIMEOUT_MS,
        maxInputChars: parsed.data.BEDROCK_MAX_INPUT_CHARS,
        transcribeLanguageCode: parsed.data.TRANSCRIBE_LANGUAGE_CODE,
        supportedLanguages,
        maxAudioBytes: parsed.data.TRANSCRIBE_MAX_AUDIO_BYTES,
        maxAudioDurationSeconds: parsed.data.TRANSCRIBE_MAX_DURATION_SECONDS,
        transcribeTimeoutSeconds: parsed.data.TRANSCRIBE_TIMEOUT_SECONDS,
        deleteAudioAfterProcessing:
          parsed.data.TRANSCRIBE_DELETE_AUDIO_AFTER_PROCESSING,
        rateLimitMaxRequests: parsed.data.AI_RATE_LIMIT_MAX_REQUESTS,
        rateLimitWindowMs: parsed.data.AI_RATE_LIMIT_WINDOW_MS,
        isBedrockConfigured: Boolean(
          parsed.data.AWS_REGION && parsed.data.BEDROCK_MODEL_ID
        ),
        isTranscribeConfigured: Boolean(
          parsed.data.AWS_REGION && parsed.data.S3_BUCKET_NAME
        ),
      };
    })(),
    isProduction: parsed.data.NODE_ENV === "production",
  };
}

export const env: AppEnv = loadEnv();
