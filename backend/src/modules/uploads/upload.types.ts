export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
] as const;

export type AllowedAudioMimeType = (typeof ALLOWED_AUDIO_MIME_TYPES)[number];

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AUDIO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB default
export const MAX_IMAGES_PER_LISTING = 5;
export const PRESIGNED_URL_EXPIRES_SECONDS = 300; // 5 minutes

export interface PresignedUploadRequest {
  fileName: string;
  contentType: AllowedImageMimeType;
  size: number;
}

export interface PresignedAudioUploadRequest {
  fileName: string;
  contentType: AllowedAudioMimeType;
  size: number;
}

export interface PresignedUploadResponse {
  uploadUrl: string;
  objectKey: string;
  expiresIn: number;
  method: "PUT";
}

export interface VerifiedS3ObjectMetadata {
  objectKey: string;
  contentType: AllowedImageMimeType;
  size: number;
  uploadedAt: Date;
}

export interface VerifiedS3AudioMetadata {
  objectKey: string;
  contentType: AllowedAudioMimeType;
  size: number;
  uploadedAt: Date;
}

export interface PresignedDownloadItem {
  objectKey: string;
  contentType: AllowedImageMimeType;
  size: number;
  uploadedAt: Date;
  url: string;
  expiresIn: number;
}
