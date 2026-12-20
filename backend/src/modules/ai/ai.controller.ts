import type { Request, Response } from "express";
import { env, type AiEnvConfig } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import {
  defaultAiFoodIntelligenceService,
  type AiFoodIntelligenceService,
} from "./ai.service.js";
import {
  aiExtractionIdParamSchema,
  createExtractFoodDetailsBodySchema,
  createPresignedAudioBodySchema,
  createStartTranscriptionBodySchema,
  transcriptionJobIdParamSchema,
} from "./ai.validation.js";

function requireAuthenticatedDonor(req: Request): {
  donorId: string;
  cognitoSub: string;
} {
  if (!req.user || !req.auth) {
    throw new ApiError(
      401,
      "Authentication required.",
      "AUTH_REQUIRED"
    );
  }
  return {
    donorId: req.user.id,
    cognitoSub: req.auth.cognitoSub,
  };
}

export function createAiController(
  aiService: AiFoodIntelligenceService = defaultAiFoodIntelligenceService,
  config: AiEnvConfig = env.ai
) {
  const extractBodySchema = createExtractFoodDetailsBodySchema(
    config.maxInputChars
  );
  const presignAudioBodySchema = createPresignedAudioBodySchema(
    config.maxAudioBytes,
    config.maxAudioDurationSeconds
  );
  const startTranscriptionBodySchema = createStartTranscriptionBodySchema(
    config.supportedLanguages,
    config.maxAudioDurationSeconds
  );

  return {
    async extractFoodDetails(req: Request, res: Response): Promise<void> {
      const { donorId, cognitoSub } = requireAuthenticatedDonor(req);
      const input = extractBodySchema.parse(req.body);

      const extraction = await aiService.extractFoodDetailsFromText({
        donorId,
        cognitoSub,
        input,
      });

      res.status(200).json({
        success: true,
        data: extraction,
      });
    },

    async createPresignedAudioUrl(req: Request, res: Response): Promise<void> {
      const { cognitoSub } = requireAuthenticatedDonor(req);
      const parsed = presignAudioBodySchema.parse(req.body);

      const presigned = await aiService.createPresignedAudioUploadUrl({
        cognitoSub,
        request: {
          fileName: parsed.fileName,
          contentType: parsed.contentType,
          size: parsed.size,
        },
      });

      res.status(200).json({
        success: true,
        data: presigned,
      });
    },

    async startTranscription(req: Request, res: Response): Promise<void> {
      const { donorId, cognitoSub } = requireAuthenticatedDonor(req);
      const input = startTranscriptionBodySchema.parse(req.body);

      const job = await aiService.startAudioTranscription({
        donorId,
        cognitoSub,
        input,
      });

      res.status(202).json({
        success: true,
        data: job,
      });
    },

    async getTranscriptionStatus(req: Request, res: Response): Promise<void> {
      const { donorId } = requireAuthenticatedDonor(req);
      const { jobId } = transcriptionJobIdParamSchema.parse(req.params);

      const job = await aiService.getTranscriptionJobStatus({
        donorId,
        jobId,
      });

      res.status(200).json({
        success: true,
        data: job,
      });
    },

    async getExtractionById(req: Request, res: Response): Promise<void> {
      const { donorId } = requireAuthenticatedDonor(req);
      const { id } = aiExtractionIdParamSchema.parse(req.params);

      const extraction = await aiService.getExtractionById({
        donorId,
        extractionId: id,
      });

      res.status(200).json({
        success: true,
        data: extraction,
      });
    },
  };
}
