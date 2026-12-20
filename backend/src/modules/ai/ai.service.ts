import crypto from "node:crypto";
import { isDatabaseConnected } from "../../config/database.js";
import { env, type AiEnvConfig } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import {
  defaultObjectStorageService,
  type ObjectStorageService,
} from "../uploads/s3.service.js";
import type {
  PresignedAudioUploadRequest,
  PresignedUploadResponse,
} from "../uploads/upload.types.js";
import {
  mongooseAiRepository,
  type AiRepository,
} from "./ai.model.js";
import {
  AI_FOOD_SAFETY_VERIFICATION_WARNING,
  type AiExtractionRecord,
  type AudioTranscriptionJobRecord,
  type ExtractFoodDetailsInput,
  type PublicAiExtractionResponse,
  type PublicTranscriptionJobResponse,
  type StartTranscriptionInput,
} from "./ai.types.js";
import {
  defaultBedrockFoodExtractor,
  type BedrockFoodExtractor,
  type BedrockImageInput,
} from "./bedrock.service.js";
import {
  defaultTranscribeService,
  type TranscribeService,
} from "./transcribe.service.js";

export interface AiServiceDependencies {
  repository?: AiRepository;
  bedrockService?: BedrockFoodExtractor;
  transcribeService?: TranscribeService;
  storageService?: ObjectStorageService;
  config?: AiEnvConfig;
  checkDatabaseReady?: () => boolean;
  nowProvider?: () => Date;
}

function toPublicAiExtractionResponse(
  record: AiExtractionRecord
): PublicAiExtractionResponse {
  return {
    id: record.id,
    donorId: record.donorId,
    source: record.source,
    transcriptionJobId: record.transcriptionJobId,
    imageObjectKey: record.imageObjectKey,
    extractedData: record.extractedData,
    confirmationRequired: true,
    safetyNotice: AI_FOOD_SAFETY_VERIFICATION_WARNING,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toPublicTranscriptionJobResponse(
  job: AudioTranscriptionJobRecord,
  extraction: AiExtractionRecord | null
): PublicTranscriptionJobResponse {
  return {
    jobId: job.id,
    status: job.status,
    languageCode: job.languageCode,
    transcriptText: job.transcriptText,
    extraction: extraction ? toPublicAiExtractionResponse(extraction) : null,
    audioCleanedUp: job.audioCleanedUp,
    failureReason: job.failureReason,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    expiresAt: job.expiresAt,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

export interface AiFoodIntelligenceService {
  extractFoodDetailsFromText(params: {
    donorId: string;
    cognitoSub: string;
    input: ExtractFoodDetailsInput;
  }): Promise<PublicAiExtractionResponse>;
  createPresignedAudioUploadUrl(params: {
    cognitoSub: string;
    request: PresignedAudioUploadRequest;
  }): Promise<PresignedUploadResponse>;
  startAudioTranscription(params: {
    donorId: string;
    cognitoSub: string;
    input: StartTranscriptionInput;
  }): Promise<PublicTranscriptionJobResponse>;
  getTranscriptionJobStatus(params: {
    donorId: string;
    jobId: string;
  }): Promise<PublicTranscriptionJobResponse>;
  getExtractionById(params: {
    donorId: string;
    extractionId: string;
  }): Promise<PublicAiExtractionResponse>;
}

export function createAiFoodIntelligenceService(
  deps: AiServiceDependencies = {}
): AiFoodIntelligenceService {
  const repository = deps.repository ?? mongooseAiRepository;
  const bedrockService = deps.bedrockService ?? defaultBedrockFoodExtractor;
  const transcribeService = deps.transcribeService ?? defaultTranscribeService;
  const storageService = deps.storageService ?? defaultObjectStorageService;
  const config = deps.config ?? env.ai;
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const nowProvider = deps.nowProvider ?? (() => new Date());

  function assertDatabaseReady(): void {
    if (!checkDatabaseReady()) {
      throw new ApiError(
        503,
        "Database service is currently unavailable.",
        "DATABASE_UNAVAILABLE"
      );
    }
  }

  async function tryCleanupTemporaryAudio(objectKey: string): Promise<boolean> {
    if (!config.deleteAudioAfterProcessing) {
      return false;
    }

    try {
      await storageService.deleteObject(objectKey);
      return true;
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Audio cleanup failure";
      console.warn(
        `[ai:cleanup] Temporary S3 audio deletion failed for key ${objectKey}: ${message}`
      );
      return false;
    }
  }

  return {
    async extractFoodDetailsFromText({
      donorId,
      cognitoSub,
      input,
    }): Promise<PublicAiExtractionResponse> {
      assertDatabaseReady();
      let imageInput: BedrockImageInput | undefined;
      let verifiedImageKey: string | null = null;

      if (input.imageObjectKey) {
        if (!bedrockService.isImageInputEnabled()) {
          throw new ApiError(
            400,
            "Image-assisted extraction is disabled for the configured Bedrock model.",
            "AI_IMAGE_INPUT_DISABLED"
          );
        }

        const verifiedImage = await storageService.verifyDonorImageObject({
          cognitoSub,
          objectKey: input.imageObjectKey,
        });
        const imageBytes = await storageService.getObjectBytes(
          verifiedImage.objectKey
        );

        imageInput = {
          contentType: verifiedImage.contentType,
          bytes: imageBytes,
        };
        verifiedImageKey = verifiedImage.objectKey;
      }

      const extractedData = await bedrockService.extractFoodDetails({
        text: input.text,
        context: input.context,
        image: imageInput,
      });

      const created = await repository.createExtraction({
        donorId,
        source: imageInput ? "text_with_image" : "text",
        transcriptionJobId: null,
        imageObjectKey: verifiedImageKey,
        modelId: bedrockService.getModelId(),
        extractedData,
      });

      return toPublicAiExtractionResponse(created);
    },

    async createPresignedAudioUploadUrl({
      cognitoSub,
      request,
    }): Promise<PresignedUploadResponse> {
      return storageService.createPresignedAiAudioUploadUrl({
        cognitoSub,
        request,
      });
    },

    async startAudioTranscription({
      donorId,
      cognitoSub,
      input,
    }): Promise<PublicTranscriptionJobResponse> {
      assertDatabaseReady();
      if (!transcribeService.isConfigured()) {
        throw new ApiError(
          503,
          "Amazon Transcribe service is not configured. Set AWS_REGION and S3_BUCKET_NAME.",
          "AI_TRANSCRIBE_UNAVAILABLE"
        );
      }

      if (!bedrockService.isConfigured()) {
        throw new ApiError(
          503,
          "Amazon Bedrock extraction service is not configured. Set AWS_REGION and BEDROCK_MODEL_ID.",
          "AI_BEDROCK_UNAVAILABLE"
        );
      }

      const languageCode =
        input.languageCode ?? config.transcribeLanguageCode;
      if (!config.supportedLanguages.includes(languageCode)) {
        throw new ApiError(
          400,
          `Language code '${languageCode}' is not supported. Supported languages: ${config.supportedLanguages.join(", ")}.`,
          "UNSUPPORTED_LANGUAGE_CODE"
        );
      }

      const verifiedAudio = await storageService.verifyDonorAudioObject({
        cognitoSub,
        objectKey: input.objectKey,
        maxBytes: config.maxAudioBytes,
      });

      const existing =
        await repository.findActiveOrCompletedTranscriptionJobByAudioKey(
          donorId,
          verifiedAudio.objectKey
        );
      if (existing) {
        throw new ApiError(
          409,
          "A transcription job already exists for this audio recording.",
          "DUPLICATE_TRANSCRIPTION_JOB"
        );
      }

      const startedAt = nowProvider();
      const expiresAt = new Date(
        startedAt.getTime() + config.transcribeTimeoutSeconds * 1000
      );
      const awsJobName = `foodrescue-${donorId.slice(-8)}-${crypto
        .randomUUID()
        .replace(/-/g, "")
        .slice(0, 16)}`;

      const createdJob = await repository.createTranscriptionJob({
        donorId,
        audioObjectKey: verifiedAudio.objectKey,
        awsJobName,
        languageCode,
        context: input.context ?? null,
        startedAt,
        expiresAt,
      });

      try {
        await transcribeService.startJob({
          jobName: createdJob.awsJobName,
          languageCode,
          s3Bucket: storageService.getBucketName(),
          objectKey: verifiedAudio.objectKey,
        });
      } catch (error: unknown) {
        const failureReason =
          error instanceof Error ? error.message : "Transcribe job start failed";
        await repository.failTranscriptionJob({
          jobId: createdJob.id,
          donorId,
          status: "failed",
          failureReason,
          completedAt: nowProvider(),
        });
        throw error;
      }

      return toPublicTranscriptionJobResponse(createdJob, null);
    },

    async getTranscriptionJobStatus({
      donorId,
      jobId,
    }): Promise<PublicTranscriptionJobResponse> {
      assertDatabaseReady();
      const job = await repository.findTranscriptionJobByIdForDonor(
        jobId,
        donorId
      );
      if (!job) {
        throw new ApiError(
          404,
          "Transcription job not found.",
          "TRANSCRIPTION_JOB_NOT_FOUND"
        );
      }

      if (job.status === "completed" && job.extractionId) {
        const existingExtraction =
          await repository.findExtractionByIdForDonor(
            job.extractionId,
            donorId
          );
        return toPublicTranscriptionJobResponse(job, existingExtraction);
      }

      if (job.status === "failed" || job.status === "timed_out") {
        return toPublicTranscriptionJobResponse(job, null);
      }

      const now = nowProvider();
      if (now.getTime() > job.expiresAt.getTime()) {
        const audioCleanedUp = await tryCleanupTemporaryAudio(
          job.audioObjectKey
        );
        const timedOutJob =
          (await repository.failTranscriptionJob({
            jobId: job.id,
            donorId,
            status: "timed_out",
            failureReason: "Audio transcription exceeded the configured timeout.",
            completedAt: now,
            audioCleanedUp,
          })) ?? job;
        return toPublicTranscriptionJobResponse(timedOutJob, null);
      }

      let transcriptText = job.transcriptText;

      if (!transcriptText) {
        const awsStatus = await transcribeService.getJobStatus(job.awsJobName);

        if (awsStatus.status === "QUEUED") {
          return toPublicTranscriptionJobResponse(job, null);
        }

        if (awsStatus.status === "IN_PROGRESS") {
          const updated =
            (await repository.markTranscriptionInProgress(job.id, donorId)) ??
            job;
          return toPublicTranscriptionJobResponse(updated, null);
        }

        if (awsStatus.status === "FAILED") {
          const audioCleanedUp = await tryCleanupTemporaryAudio(
            job.audioObjectKey
          );
          const failedJob =
            (await repository.failTranscriptionJob({
              jobId: job.id,
              donorId,
              status: "failed",
              failureReason:
                awsStatus.failureReason ?? "Amazon Transcribe job failed.",
              completedAt: now,
              audioCleanedUp,
            })) ?? job;
          return toPublicTranscriptionJobResponse(failedJob, null);
        }

        if (!awsStatus.transcriptFileUri) {
          throw new ApiError(
            502,
            "Completed Transcribe job is missing transcript output URI.",
            "TRANSCRIBE_INVALID_RESPONSE"
          );
        }

        transcriptText = await transcribeService.fetchTranscriptText(
          awsStatus.transcriptFileUri
        );
      }

      const claimed = await repository.claimExtractionProcessing(
        job.id,
        donorId,
        transcriptText
      );

      if (!claimed) {
        const refreshed = await repository.findTranscriptionJobByIdForDonor(
          job.id,
          donorId
        );
        if (refreshed?.status === "completed" && refreshed.extractionId) {
          const cachedExtraction =
            await repository.findExtractionByIdForDonor(
              refreshed.extractionId,
              donorId
            );
          return toPublicTranscriptionJobResponse(
            refreshed,
            cachedExtraction
          );
        }
        return toPublicTranscriptionJobResponse(refreshed ?? job, null);
      }

      const boundedTranscript = transcriptText.slice(0, config.maxInputChars);
      let extractionRecord: AiExtractionRecord;

      try {
        const extractedData = await bedrockService.extractFoodDetails({
          text: boundedTranscript,
          context: job.context ?? undefined,
        });

        extractionRecord = await repository.createExtraction({
          donorId,
          source: "voice",
          transcriptionJobId: job.id,
          imageObjectKey: null,
          modelId: bedrockService.getModelId(),
          extractedData,
        });
      } catch (error: unknown) {
        await repository.releaseExtractionProcessingClaim(job.id, donorId);
        throw error;
      }

      const audioCleanedUp = await tryCleanupTemporaryAudio(
        job.audioObjectKey
      );

      const completedJob =
        (await repository.completeTranscriptionJob({
          jobId: job.id,
          donorId,
          transcriptText: boundedTranscript,
          extractionId: extractionRecord.id,
          audioCleanedUp,
          completedAt: nowProvider(),
        })) ?? claimed;

      return toPublicTranscriptionJobResponse(completedJob, extractionRecord);
    },

    async getExtractionById({
      donorId,
      extractionId,
    }): Promise<PublicAiExtractionResponse> {
      assertDatabaseReady();
      const record = await repository.findExtractionByIdForDonor(
        extractionId,
        donorId
      );
      if (!record) {
        throw new ApiError(
          404,
          "AI extraction record not found.",
          "AI_EXTRACTION_NOT_FOUND"
        );
      }
      return toPublicAiExtractionResponse(record);
    },
  };
}

export const defaultAiFoodIntelligenceService: AiFoodIntelligenceService =
  createAiFoodIntelligenceService();
