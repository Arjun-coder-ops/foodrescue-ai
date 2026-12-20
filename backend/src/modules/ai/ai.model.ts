import mongoose, { Schema, type HydratedDocument, Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import {
  FOOD_CATEGORIES,
  FOOD_TYPES,
  QUANTITY_UNITS,
} from "../listings/listing.types.js";
import {
  AI_EXTRACTION_SOURCES,
  TRANSCRIPTION_JOB_STATUSES,
  type AiExtractionRecord,
  type AiExtractionSource,
  type AudioTranscriptionJobRecord,
  type ExtractedFoodDetails,
  type TranscriptionJobStatus,
} from "./ai.types.js";

interface AiExtractionDocumentFields {
  donorId: Types.ObjectId;
  source: AiExtractionSource;
  transcriptionJobId: Types.ObjectId | null;
  imageObjectKey: string | null;
  modelId: string;
  extractedData: ExtractedFoodDetails;
  confirmationRequired: true;
  createdAt: Date;
  updatedAt: Date;
}

const extractedDataSchema = new Schema<ExtractedFoodDetails>(
  {
    foodName: { type: String, default: null, maxlength: 120 },
    description: { type: String, default: null, maxlength: 1000 },
    category: {
      type: String,
      enum: [...FOOD_CATEGORIES, null],
      default: null,
    },
    quantity: { type: Number, default: null },
    quantityUnit: {
      type: String,
      enum: [...QUANTITY_UNITS, null],
      default: null,
    },
    foodType: {
      type: String,
      enum: FOOD_TYPES,
      default: "unknown",
      required: true,
    },
    preparedAt: { type: String, default: null },
    safeUntil: { type: String, default: null },
    pickupAddress: { type: String, default: null, maxlength: 300 },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    warnings: { type: [String], default: [] },
    missingFields: { type: [String], default: [] },
  },
  { _id: false }
);

const aiExtractionSchema = new Schema<AiExtractionDocumentFields>(
  {
    donorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: AI_EXTRACTION_SOURCES,
      required: true,
    },
    transcriptionJobId: {
      type: Schema.Types.ObjectId,
      ref: "AudioTranscriptionJob",
      default: null,
    },
    imageObjectKey: {
      type: String,
      default: null,
      maxlength: 512,
    },
    modelId: {
      type: String,
      required: true,
      maxlength: 200,
    },
    extractedData: {
      type: extractedDataSchema,
      required: true,
    },
    confirmationRequired: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "ai_extractions",
  }
);

aiExtractionSchema.index({ donorId: 1, createdAt: -1 });
aiExtractionSchema.index(
  { transcriptionJobId: 1 },
  {
    unique: true,
    partialFilterExpression: { transcriptionJobId: { $type: "objectId" } },
  }
);

export type AiExtractionDocument =
  HydratedDocument<AiExtractionDocumentFields>;

export const AiExtractionModel = mongoose.model<AiExtractionDocumentFields>(
  "AiExtraction",
  aiExtractionSchema
);

interface AudioTranscriptionJobDocumentFields {
  donorId: Types.ObjectId;
  audioObjectKey: string;
  awsJobName: string;
  languageCode: string;
  context: string | null;
  status: TranscriptionJobStatus;
  transcriptText: string | null;
  extractionId: Types.ObjectId | null;
  processingExtraction: boolean;
  audioCleanedUp: boolean;
  failureReason: string | null;
  startedAt: Date;
  completedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const audioTranscriptionJobSchema =
  new Schema<AudioTranscriptionJobDocumentFields>(
    {
      donorId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
      },
      audioObjectKey: {
        type: String,
        required: true,
        maxlength: 512,
      },
      awsJobName: {
        type: String,
        required: true,
        unique: true,
        maxlength: 200,
      },
      languageCode: {
        type: String,
        required: true,
        maxlength: 16,
      },
      context: {
        type: String,
        default: null,
        maxlength: 500,
      },
      status: {
        type: String,
        enum: TRANSCRIPTION_JOB_STATUSES,
        required: true,
        default: "queued",
      },
      transcriptText: {
        type: String,
        default: null,
      },
      extractionId: {
        type: Schema.Types.ObjectId,
        ref: "AiExtraction",
        default: null,
      },
      processingExtraction: {
        type: Boolean,
        required: true,
        default: false,
      },
      audioCleanedUp: {
        type: Boolean,
        required: true,
        default: false,
      },
      failureReason: {
        type: String,
        default: null,
        maxlength: 500,
      },
      startedAt: {
        type: Date,
        required: true,
      },
      completedAt: {
        type: Date,
        default: null,
      },
      expiresAt: {
        type: Date,
        required: true,
      },
    },
    {
      timestamps: true,
      collection: "ai_transcription_jobs",
    }
  );

audioTranscriptionJobSchema.index({ donorId: 1, createdAt: -1 });
audioTranscriptionJobSchema.index(
  { donorId: 1, audioObjectKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["queued", "in_progress", "completed"] },
    },
  }
);

export type AudioTranscriptionJobDocument =
  HydratedDocument<AudioTranscriptionJobDocumentFields>;

export const AudioTranscriptionJobModel =
  mongoose.model<AudioTranscriptionJobDocumentFields>(
    "AudioTranscriptionJob",
    audioTranscriptionJobSchema
  );

function toAiExtractionRecord(
  doc: AiExtractionDocumentFields & { _id: Types.ObjectId }
): AiExtractionRecord {
  return {
    id: doc._id.toString(),
    donorId: doc.donorId.toString(),
    source: doc.source,
    transcriptionJobId: doc.transcriptionJobId
      ? doc.transcriptionJobId.toString()
      : null,
    imageObjectKey: doc.imageObjectKey,
    modelId: doc.modelId,
    extractedData: doc.extractedData,
    confirmationRequired: true,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toTranscriptionJobRecord(
  doc: AudioTranscriptionJobDocumentFields & { _id: Types.ObjectId }
): AudioTranscriptionJobRecord {
  return {
    id: doc._id.toString(),
    donorId: doc.donorId.toString(),
    audioObjectKey: doc.audioObjectKey,
    awsJobName: doc.awsJobName,
    languageCode: doc.languageCode,
    context: doc.context,
    status: doc.status,
    transcriptText: doc.transcriptText,
    extractionId: doc.extractionId ? doc.extractionId.toString() : null,
    audioCleanedUp: doc.audioCleanedUp,
    failureReason: doc.failureReason,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt,
    expiresAt: doc.expiresAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function isMongoDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export interface CreateAiExtractionParams {
  donorId: string;
  source: AiExtractionSource;
  transcriptionJobId: string | null;
  imageObjectKey: string | null;
  modelId: string;
  extractedData: ExtractedFoodDetails;
}

export interface CreateTranscriptionJobParams {
  donorId: string;
  audioObjectKey: string;
  awsJobName: string;
  languageCode: string;
  context: string | null;
  startedAt: Date;
  expiresAt: Date;
}

export interface AiRepository {
  createExtraction(params: CreateAiExtractionParams): Promise<AiExtractionRecord>;
  findExtractionByIdForDonor(
    id: string,
    donorId: string
  ): Promise<AiExtractionRecord | null>;
  createTranscriptionJob(
    params: CreateTranscriptionJobParams
  ): Promise<AudioTranscriptionJobRecord>;
  findTranscriptionJobByIdForDonor(
    jobId: string,
    donorId: string
  ): Promise<AudioTranscriptionJobRecord | null>;
  findActiveOrCompletedTranscriptionJobByAudioKey(
    donorId: string,
    audioObjectKey: string
  ): Promise<AudioTranscriptionJobRecord | null>;
  markTranscriptionInProgress(
    jobId: string,
    donorId: string
  ): Promise<AudioTranscriptionJobRecord | null>;
  claimExtractionProcessing(
    jobId: string,
    donorId: string,
    transcriptText: string
  ): Promise<AudioTranscriptionJobRecord | null>;
  completeTranscriptionJob(params: {
    jobId: string;
    donorId: string;
    transcriptText: string;
    extractionId: string;
    audioCleanedUp: boolean;
    completedAt: Date;
  }): Promise<AudioTranscriptionJobRecord | null>;
  failTranscriptionJob(params: {
    jobId: string;
    donorId: string;
    status: "failed" | "timed_out";
    failureReason: string;
    completedAt: Date;
    audioCleanedUp?: boolean;
  }): Promise<AudioTranscriptionJobRecord | null>;
  releaseExtractionProcessingClaim(
    jobId: string,
    donorId: string
  ): Promise<void>;
}

export const mongooseAiRepository: AiRepository = {
  async createExtraction(
    params: CreateAiExtractionParams
  ): Promise<AiExtractionRecord> {
    try {
      const created = await AiExtractionModel.create({
        donorId: new Types.ObjectId(params.donorId),
        source: params.source,
        transcriptionJobId: params.transcriptionJobId
          ? new Types.ObjectId(params.transcriptionJobId)
          : null,
        imageObjectKey: params.imageObjectKey,
        modelId: params.modelId,
        extractedData: params.extractedData,
        confirmationRequired: true,
      });
      return toAiExtractionRecord(created);
    } catch (error: unknown) {
      if (isMongoDuplicateKeyError(error)) {
        throw new ApiError(
          409,
          "An AI extraction already exists for this transcription job.",
          "DUPLICATE_EXTRACTION"
        );
      }
      throw error;
    }
  },

  async findExtractionByIdForDonor(
    id: string,
    donorId: string
  ): Promise<AiExtractionRecord | null> {
    if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(donorId)) {
      return null;
    }
    const found = await AiExtractionModel.findOne({
      _id: new Types.ObjectId(id),
      donorId: new Types.ObjectId(donorId),
    });
    return found ? toAiExtractionRecord(found) : null;
  },

  async createTranscriptionJob(
    params: CreateTranscriptionJobParams
  ): Promise<AudioTranscriptionJobRecord> {
    try {
      const created = await AudioTranscriptionJobModel.create({
        donorId: new Types.ObjectId(params.donorId),
        audioObjectKey: params.audioObjectKey,
        awsJobName: params.awsJobName,
        languageCode: params.languageCode,
        context: params.context,
        status: "queued",
        startedAt: params.startedAt,
        expiresAt: params.expiresAt,
      });
      return toTranscriptionJobRecord(created);
    } catch (error: unknown) {
      if (isMongoDuplicateKeyError(error)) {
        throw new ApiError(
          409,
          "A transcription job already exists for this audio recording.",
          "DUPLICATE_TRANSCRIPTION_JOB"
        );
      }
      throw error;
    }
  },

  async findTranscriptionJobByIdForDonor(
    jobId: string,
    donorId: string
  ): Promise<AudioTranscriptionJobRecord | null> {
    if (!Types.ObjectId.isValid(jobId) || !Types.ObjectId.isValid(donorId)) {
      return null;
    }
    const found = await AudioTranscriptionJobModel.findOne({
      _id: new Types.ObjectId(jobId),
      donorId: new Types.ObjectId(donorId),
    });
    return found ? toTranscriptionJobRecord(found) : null;
  },

  async findActiveOrCompletedTranscriptionJobByAudioKey(
    donorId: string,
    audioObjectKey: string
  ): Promise<AudioTranscriptionJobRecord | null> {
    if (!Types.ObjectId.isValid(donorId)) {
      return null;
    }
    const found = await AudioTranscriptionJobModel.findOne({
      donorId: new Types.ObjectId(donorId),
      audioObjectKey,
      status: { $in: ["queued", "in_progress", "completed"] },
    });
    return found ? toTranscriptionJobRecord(found) : null;
  },

  async markTranscriptionInProgress(
    jobId: string,
    donorId: string
  ): Promise<AudioTranscriptionJobRecord | null> {
    const updated = await AudioTranscriptionJobModel.findOneAndUpdate(
      {
        _id: new Types.ObjectId(jobId),
        donorId: new Types.ObjectId(donorId),
        status: "queued",
      },
      { $set: { status: "in_progress" } },
      { new: true }
    );
    return updated ? toTranscriptionJobRecord(updated) : null;
  },

  async claimExtractionProcessing(
    jobId: string,
    donorId: string,
    transcriptText: string
  ): Promise<AudioTranscriptionJobRecord | null> {
    const updated = await AudioTranscriptionJobModel.findOneAndUpdate(
      {
        _id: new Types.ObjectId(jobId),
        donorId: new Types.ObjectId(donorId),
        status: { $in: ["queued", "in_progress"] },
        extractionId: null,
        processingExtraction: false,
      },
      {
        $set: {
          status: "in_progress",
          transcriptText,
          processingExtraction: true,
        },
      },
      { new: true }
    );
    return updated ? toTranscriptionJobRecord(updated) : null;
  },

  async completeTranscriptionJob(params: {
    jobId: string;
    donorId: string;
    transcriptText: string;
    extractionId: string;
    audioCleanedUp: boolean;
    completedAt: Date;
  }): Promise<AudioTranscriptionJobRecord | null> {
    const updated = await AudioTranscriptionJobModel.findOneAndUpdate(
      {
        _id: new Types.ObjectId(params.jobId),
        donorId: new Types.ObjectId(params.donorId),
        extractionId: null,
      },
      {
        $set: {
          status: "completed",
          transcriptText: params.transcriptText,
          extractionId: new Types.ObjectId(params.extractionId),
          processingExtraction: false,
          audioCleanedUp: params.audioCleanedUp,
          completedAt: params.completedAt,
          failureReason: null,
        },
      },
      { new: true }
    );
    return updated ? toTranscriptionJobRecord(updated) : null;
  },

  async failTranscriptionJob(params: {
    jobId: string;
    donorId: string;
    status: "failed" | "timed_out";
    failureReason: string;
    completedAt: Date;
    audioCleanedUp?: boolean;
  }): Promise<AudioTranscriptionJobRecord | null> {
    const setFields: Record<string, unknown> = {
      status: params.status,
      failureReason: params.failureReason.slice(0, 500),
      processingExtraction: false,
      completedAt: params.completedAt,
    };
    if (typeof params.audioCleanedUp === "boolean") {
      setFields.audioCleanedUp = params.audioCleanedUp;
    }

    const updated = await AudioTranscriptionJobModel.findOneAndUpdate(
      {
        _id: new Types.ObjectId(params.jobId),
        donorId: new Types.ObjectId(params.donorId),
        status: { $in: ["queued", "in_progress"] },
      },
      { $set: setFields },
      { new: true }
    );
    return updated ? toTranscriptionJobRecord(updated) : null;
  },

  async releaseExtractionProcessingClaim(
    jobId: string,
    donorId: string
  ): Promise<void> {
    await AudioTranscriptionJobModel.updateOne(
      {
        _id: new Types.ObjectId(jobId),
        donorId: new Types.ObjectId(donorId),
        status: { $in: ["queued", "in_progress"] },
        extractionId: null,
      },
      { $set: { processingExtraction: false } }
    );
  },
};
