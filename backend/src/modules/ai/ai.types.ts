import type {
  FoodCategory,
  FoodType,
  QuantityUnit,
} from "../listings/listing.types.js";

export const AI_EXTRACTION_SOURCES = ["text", "voice", "text_with_image"] as const;
export type AiExtractionSource = (typeof AI_EXTRACTION_SOURCES)[number];

export const TRANSCRIPTION_JOB_STATUSES = [
  "queued",
  "in_progress",
  "completed",
  "failed",
  "timed_out",
] as const;
export type TranscriptionJobStatus =
  (typeof TRANSCRIPTION_JOB_STATUSES)[number];

export const AI_FOOD_SAFETY_VERIFICATION_WARNING =
  "AI-extracted details require explicit donor verification. The system does not verify or certify food safety, quantity, preparation time, or safe-until deadlines.";

export interface ExtractedFoodDetails {
  foodName: string | null;
  description: string | null;
  category: FoodCategory | null;
  quantity: number | null;
  quantityUnit: QuantityUnit | null;
  foodType: FoodType;
  preparedAt: string | null;
  safeUntil: string | null;
  pickupAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  confidence: number;
  warnings: string[];
  missingFields: string[];
}

export interface AiExtractionRecord {
  id: string;
  donorId: string;
  source: AiExtractionSource;
  transcriptionJobId: string | null;
  imageObjectKey: string | null;
  modelId: string;
  extractedData: ExtractedFoodDetails;
  confirmationRequired: true;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicAiExtractionResponse {
  id: string;
  donorId: string;
  source: AiExtractionSource;
  transcriptionJobId: string | null;
  imageObjectKey: string | null;
  extractedData: ExtractedFoodDetails;
  confirmationRequired: true;
  safetyNotice: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AudioTranscriptionJobRecord {
  id: string;
  donorId: string;
  audioObjectKey: string;
  awsJobName: string;
  languageCode: string;
  context: string | null;
  status: TranscriptionJobStatus;
  transcriptText: string | null;
  extractionId: string | null;
  audioCleanedUp: boolean;
  failureReason: string | null;
  startedAt: Date;
  completedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicTranscriptionJobResponse {
  jobId: string;
  status: TranscriptionJobStatus;
  languageCode: string;
  transcriptText: string | null;
  extraction: PublicAiExtractionResponse | null;
  audioCleanedUp: boolean;
  failureReason: string | null;
  startedAt: Date;
  completedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExtractFoodDetailsInput {
  text: string;
  context?: string;
  imageObjectKey?: string;
}

export interface StartTranscriptionInput {
  objectKey: string;
  languageCode?: string;
  context?: string;
  durationSeconds?: number;
}
