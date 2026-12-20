import {
  GetTranscriptionJobCommand,
  StartTranscriptionJobCommand,
  TranscribeClient,
  type LanguageCode,
  type MediaFormat,
} from "@aws-sdk/client-transcribe";
import { env, type AiEnvConfig } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";

export type AwsTranscribeStatus =
  | "QUEUED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED";

export interface TranscribeJobStatusResult {
  awsJobName: string;
  status: AwsTranscribeStatus;
  transcriptFileUri?: string;
  failureReason?: string;
}

export interface TranscribeSdkAdapter {
  startTranscriptionJob(params: {
    jobName: string;
    languageCode: string;
    mediaFileUri: string;
    mediaFormat: MediaFormat;
  }): Promise<void>;
  getTranscriptionJob(jobName: string): Promise<TranscribeJobStatusResult>;
  fetchTranscriptText(transcriptFileUri: string): Promise<string>;
}

export interface TranscribeService {
  isConfigured(): boolean;
  startJob(params: {
    jobName: string;
    languageCode: string;
    s3Bucket: string;
    objectKey: string;
  }): Promise<void>;
  getJobStatus(jobName: string): Promise<TranscribeJobStatusResult>;
  fetchTranscriptText(transcriptFileUri: string): Promise<string>;
}

function getMediaFormatFromKey(objectKey: string): MediaFormat {
  const lower = objectKey.toLowerCase();
  if (lower.endsWith(".webm")) return "webm";
  if (lower.endsWith(".mp4")) return "mp4";
  if (lower.endsWith(".mp3")) return "mp3";
  if (lower.endsWith(".wav")) return "wav";
  if (lower.endsWith(".ogg")) return "ogg";
  throw new ApiError(
    400,
    "Unsupported audio file extension for Amazon Transcribe.",
    "UNSUPPORTED_AUDIO_FORMAT"
  );
}

function createDefaultTranscribeSdkAdapter(
  region: string,
  requestTimeoutMs: number
): TranscribeSdkAdapter {
  const client = new TranscribeClient({ region });

  return {
    async startTranscriptionJob(params): Promise<void> {
      const command = new StartTranscriptionJobCommand({
        TranscriptionJobName: params.jobName,
        LanguageCode: params.languageCode as LanguageCode,
        MediaFormat: params.mediaFormat,
        Media: {
          MediaFileUri: params.mediaFileUri,
        },
      });
      await client.send(command);
    },

    async getTranscriptionJob(
      jobName: string
    ): Promise<TranscribeJobStatusResult> {
      const command = new GetTranscriptionJobCommand({
        TranscriptionJobName: jobName,
      });
      const response = await client.send(command);
      const job = response.TranscriptionJob;
      if (!job || !job.TranscriptionJobStatus) {
        throw new ApiError(
          502,
          "Amazon Transcribe returned an empty job status.",
          "TRANSCRIBE_INVALID_RESPONSE"
        );
      }

      return {
        awsJobName: job.TranscriptionJobName ?? jobName,
        status: job.TranscriptionJobStatus as AwsTranscribeStatus,
        transcriptFileUri: job.Transcript?.TranscriptFileUri,
        failureReason: job.FailureReason,
      };
    },

    async fetchTranscriptText(transcriptFileUri: string): Promise<string> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), requestTimeoutMs);

      try {
        const response = await fetch(transcriptFileUri, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new ApiError(
            502,
            "Failed to download transcription result from Amazon Transcribe.",
            "TRANSCRIBE_DOWNLOAD_FAILED"
          );
        }

        const payload = (await response.json()) as {
          results?: { transcripts?: Array<{ transcript?: string }> };
        };

        const transcript = payload.results?.transcripts
          ?.map((item) => item.transcript?.trim() ?? "")
          .filter((text) => text.length > 0)
          .join(" ")
          .trim();

        if (!transcript) {
          throw new ApiError(
            422,
            "No intelligible speech was detected in the audio recording.",
            "EMPTY_TRANSCRIPT"
          );
        }

        return transcript;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

function getTranscribeErrorMeta(error: unknown): {
  name: string;
  statusCode?: number;
  message: string;
} {
  if (!error || typeof error !== "object") {
    return { name: "UnknownError", message: "Unknown Transcribe error" };
  }
  const err = error as {
    name?: string;
    message?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return {
    name: err.name ?? "Error",
    statusCode: err.$metadata?.httpStatusCode,
    message: err.message ?? "Transcribe error",
  };
}

export function createTranscribeService(options?: {
  config?: AiEnvConfig;
  sdkAdapter?: TranscribeSdkAdapter;
}): TranscribeService {
  const config = options?.config ?? env.ai;
  let cachedAdapter: TranscribeSdkAdapter | null = options?.sdkAdapter ?? null;

  function requireAdapter(): TranscribeSdkAdapter {
    if (!config.isTranscribeConfigured || !config.region) {
      throw new ApiError(
        503,
        "Amazon Transcribe service is not configured. Set AWS_REGION and S3_BUCKET_NAME.",
        "AI_TRANSCRIBE_UNAVAILABLE"
      );
    }

    if (!cachedAdapter) {
      cachedAdapter = createDefaultTranscribeSdkAdapter(
        config.region,
        config.bedrockRequestTimeoutMs
      );
    }

    return cachedAdapter;
  }

  return {
    isConfigured(): boolean {
      return config.isTranscribeConfigured;
    },

    async startJob(params: {
      jobName: string;
      languageCode: string;
      s3Bucket: string;
      objectKey: string;
    }): Promise<void> {
      const adapter = requireAdapter();
      const mediaFormat = getMediaFormatFromKey(params.objectKey);
      const mediaFileUri = `s3://${params.s3Bucket}/${params.objectKey}`;

      try {
        await adapter.startTranscriptionJob({
          jobName: params.jobName,
          languageCode: params.languageCode,
          mediaFileUri,
          mediaFormat,
        });
      } catch (error: unknown) {
        if (error instanceof ApiError) throw error;
        const meta = getTranscribeErrorMeta(error);
        if (meta.name === "ConflictException") {
          throw new ApiError(
            409,
            "A transcription job with this name already exists.",
            "DUPLICATE_TRANSCRIPTION_JOB"
          );
        }
        if (
          meta.name === "LimitExceededException" ||
          meta.statusCode === 429
        ) {
          throw new ApiError(
            429,
            "Amazon Transcribe is currently rate-limited. Please retry shortly.",
            "AI_RATE_LIMITED"
          );
        }
        console.error(
          `[ai:transcribe] Failed to start job (${meta.name}): ${meta.message}`
        );
        throw new ApiError(
          502,
          "Unable to start audio transcription job.",
          "TRANSCRIBE_START_FAILED"
        );
      }
    },

    async getJobStatus(jobName: string): Promise<TranscribeJobStatusResult> {
      const adapter = requireAdapter();
      try {
        return await adapter.getTranscriptionJob(jobName);
      } catch (error: unknown) {
        if (error instanceof ApiError) throw error;
        const meta = getTranscribeErrorMeta(error);
        if (meta.statusCode === 429 || meta.name === "LimitExceededException") {
          throw new ApiError(
            429,
            "Amazon Transcribe polling is currently throttled.",
            "AI_RATE_LIMITED"
          );
        }
        console.error(
          `[ai:transcribe] Failed to poll job (${meta.name}): ${meta.message}`
        );
        throw new ApiError(
          502,
          "Unable to check audio transcription job status.",
          "TRANSCRIBE_STATUS_FAILED"
        );
      }
    },

    async fetchTranscriptText(transcriptFileUri: string): Promise<string> {
      const adapter = requireAdapter();
      try {
        return await adapter.fetchTranscriptText(transcriptFileUri);
      } catch (error: unknown) {
        if (error instanceof ApiError) throw error;
        const meta = getTranscribeErrorMeta(error);
        if (meta.name === "AbortError" || meta.name === "TimeoutError") {
          throw new ApiError(
            504,
            "Timed out fetching transcription result.",
            "TRANSCRIBE_TIMEOUT"
          );
        }
        console.error(
          `[ai:transcribe] Failed to fetch transcript (${meta.name}): ${meta.message}`
        );
        throw new ApiError(
          502,
          "Unable to retrieve transcription transcript text.",
          "TRANSCRIBE_DOWNLOAD_FAILED"
        );
      }
    },
  };
}

export const defaultTranscribeService: TranscribeService =
  createTranscribeService();
