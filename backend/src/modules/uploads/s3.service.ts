import crypto from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env, type S3EnvConfig } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import {
  ALLOWED_AUDIO_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_AUDIO_SIZE_BYTES,
  MAX_IMAGE_SIZE_BYTES,
  PRESIGNED_URL_EXPIRES_SECONDS,
  type AllowedAudioMimeType,
  type AllowedImageMimeType,
  type PresignedAudioUploadRequest,
  type PresignedUploadRequest,
  type PresignedUploadResponse,
  type VerifiedS3AudioMetadata,
  type VerifiedS3ObjectMetadata,
} from "./upload.types.js";

export interface S3SdkAdapter {
  headObject(params: {
    bucket: string;
    key: string;
  }): Promise<{
    contentType?: string;
    contentLength?: number;
    lastModified?: Date;
  }>;
  signPutObject(params: {
    bucket: string;
    key: string;
    contentType: string;
    contentLength: number;
    expiresIn: number;
  }): Promise<string>;
  signGetObject(params: {
    bucket: string;
    key: string;
    expiresIn: number;
  }): Promise<string>;
  getObjectBytes?(params: {
    bucket: string;
    key: string;
  }): Promise<Uint8Array>;
  deleteObject?(params: {
    bucket: string;
    key: string;
  }): Promise<void>;
}

export interface ObjectStorageService {
  getBucketName(): string;
  createPresignedUploadUrl(params: {
    cognitoSub: string;
    request: PresignedUploadRequest;
  }): Promise<PresignedUploadResponse>;
  verifyDonorImageObject(params: {
    cognitoSub: string;
    objectKey: string;
  }): Promise<VerifiedS3ObjectMetadata>;
  createPresignedRescueProofUploadUrl(params: {
    cognitoSub: string;
    request: PresignedUploadRequest;
  }): Promise<PresignedUploadResponse>;
  verifyRescueProofImageObject(params: {
    cognitoSub: string;
    objectKey: string;
  }): Promise<VerifiedS3ObjectMetadata>;
  createPresignedAiAudioUploadUrl(params: {
    cognitoSub: string;
    request: PresignedAudioUploadRequest;
  }): Promise<PresignedUploadResponse>;
  verifyDonorAudioObject(params: {
    cognitoSub: string;
    objectKey: string;
    maxBytes?: number;
  }): Promise<VerifiedS3AudioMetadata>;
  createPresignedReadUrl(objectKey: string): Promise<{
    url: string;
    expiresIn: number;
  }>;
  getObjectBytes(objectKey: string): Promise<Uint8Array>;
  deleteObject(objectKey: string): Promise<void>;
}

const MIME_TO_CANONICAL_EXT: Record<AllowedImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const AUDIO_MIME_TO_CANONICAL_EXT: Record<AllowedAudioMimeType, string> = {
  "audio/webm": "webm",
  "audio/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
};

const SAFE_OBJECT_FILENAME_REGEX = /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/;
const SAFE_AUDIO_FILENAME_REGEX =
  /^[a-zA-Z0-9._-]+\.(webm|mp4|mp3|wav|ogg)$/;

function isAllowedMimeType(value: string): value is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(value);
}

function isAllowedAudioMimeType(value: string): value is AllowedAudioMimeType {
  return (ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(value);
}

function sanitizeBasename(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, "");
  const slug = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug;
}

type ScopedFolder = "food-listings" | "rescue-proofs" | "ai-audio";

function generateScopedObjectKeyWithExt(
  cognitoSub: string,
  folder: ScopedFolder,
  fileName: string,
  ext: string
): string {
  const safeSlug = sanitizeBasename(fileName);
  const uniqueId = crypto.randomUUID();
  const uniqueFileName = safeSlug
    ? `${uniqueId}-${safeSlug}.${ext}`
    : `${uniqueId}.${ext}`;
  const safeSub = cognitoSub.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `users/${safeSub}/${folder}/${uniqueFileName}`;
}

function generateScopedObjectKey(
  cognitoSub: string,
  folder: "food-listings" | "rescue-proofs",
  fileName: string,
  contentType: AllowedImageMimeType
): string {
  return generateScopedObjectKeyWithExt(
    cognitoSub,
    folder,
    fileName,
    MIME_TO_CANONICAL_EXT[contentType]
  );
}

export function generateFoodListingObjectKey(
  cognitoSub: string,
  fileName: string,
  contentType: AllowedImageMimeType
): string {
  return generateScopedObjectKey(
    cognitoSub,
    "food-listings",
    fileName,
    contentType
  );
}

export function generateRescueProofObjectKey(
  cognitoSub: string,
  fileName: string,
  contentType: AllowedImageMimeType
): string {
  return generateScopedObjectKey(
    cognitoSub,
    "rescue-proofs",
    fileName,
    contentType
  );
}

export function generateAiAudioObjectKey(
  cognitoSub: string,
  fileName: string,
  contentType: AllowedAudioMimeType
): string {
  return generateScopedObjectKeyWithExt(
    cognitoSub,
    "ai-audio",
    fileName,
    AUDIO_MIME_TO_CANONICAL_EXT[contentType]
  );
}

function assertOwnedScopedObjectKey(
  objectKey: string,
  cognitoSub: string,
  folder: ScopedFolder,
  ownerLabel: string,
  filenameRegex: RegExp = SAFE_OBJECT_FILENAME_REGEX
): void {
  const safeSub = cognitoSub.replace(/[^a-zA-Z0-9._-]/g, "_");
  const expectedPrefix = `users/${safeSub}/${folder}/`;

  if (
    !objectKey ||
    objectKey.includes("..") ||
    objectKey.includes("\\") ||
    objectKey.includes("://") ||
    objectKey.includes("?") ||
    !objectKey.startsWith(expectedPrefix)
  ) {
    throw new ApiError(
      403,
      `S3 object key does not belong to the authenticated ${ownerLabel}.`,
      "FORBIDDEN_OBJECT_KEY"
    );
  }

  const filePart = objectKey.slice(expectedPrefix.length);
  if (!filenameRegex.test(filePart)) {
    throw new ApiError(
      403,
      "S3 object key format is invalid or unsupported.",
      "FORBIDDEN_OBJECT_KEY"
    );
  }
}

export function assertOwnedFoodListingObjectKey(
  objectKey: string,
  cognitoSub: string
): void {
  assertOwnedScopedObjectKey(objectKey, cognitoSub, "food-listings", "donor");
}

export function assertOwnedRescueProofObjectKey(
  objectKey: string,
  cognitoSub: string
): void {
  assertOwnedScopedObjectKey(objectKey, cognitoSub, "rescue-proofs", "user");
}

export function assertOwnedAiAudioObjectKey(
  objectKey: string,
  cognitoSub: string
): void {
  assertOwnedScopedObjectKey(
    objectKey,
    cognitoSub,
    "ai-audio",
    "donor",
    SAFE_AUDIO_FILENAME_REGEX
  );
}

function isS3NotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const errObj = error as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    errObj.name === "NotFound" ||
    errObj.name === "NoSuchKey" ||
    errObj.Code === "NotFound" ||
    errObj.Code === "NoSuchKey" ||
    errObj.$metadata?.httpStatusCode === 404
  );
}

function createDefaultSdkAdapter(region: string): S3SdkAdapter {
  const client = new S3Client({ region });

  return {
    async headObject({ bucket, key }) {
      const response = await client.send(
        new HeadObjectCommand({
          Bucket: bucket,
          Key: key,
        })
      );
      return {
        contentType: response.ContentType,
        contentLength: response.ContentLength,
        lastModified: response.LastModified,
      };
    },
    async signPutObject({
      bucket,
      key,
      contentType,
      contentLength,
      expiresIn,
    }) {
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: contentLength,
      });
      return getSignedUrl(client, command, { expiresIn });
    },
    async signGetObject({ bucket, key, expiresIn }) {
      const command = new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      });
      return getSignedUrl(client, command, { expiresIn });
    },
    async getObjectBytes({ bucket, key }) {
      const response = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
        })
      );
      if (!response.Body) {
        throw new ApiError(
          502,
          "S3 object body was empty.",
          "S3_OBJECT_EMPTY"
        );
      }
      return response.Body.transformToByteArray();
    },
    async deleteObject({ bucket, key }) {
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key,
        })
      );
    },
  };
}

export function createS3ObjectStorageService(
  config: S3EnvConfig = env.s3,
  sdkAdapterOverride?: S3SdkAdapter
): ObjectStorageService {
  let cachedAdapter: S3SdkAdapter | null = sdkAdapterOverride ?? null;

  function requireS3Context(): { bucket: string; adapter: S3SdkAdapter } {
    if (!config.isConfigured || !config.region || !config.bucketName) {
      throw new ApiError(
        503,
        "Object storage service is not configured. Set AWS_REGION and S3_BUCKET_NAME.",
        "S3_SERVICE_UNAVAILABLE"
      );
    }

    if (!cachedAdapter) {
      cachedAdapter = createDefaultSdkAdapter(config.region);
    }

    return {
      bucket: config.bucketName,
      adapter: cachedAdapter,
    };
  }

  async function signUploadForFolder(
    cognitoSub: string,
    folder: "food-listings" | "rescue-proofs",
    request: PresignedUploadRequest
  ): Promise<PresignedUploadResponse> {
    const { bucket, adapter } = requireS3Context();
    const objectKey = generateScopedObjectKey(
      cognitoSub,
      folder,
      request.fileName,
      request.contentType
    );

    try {
      const uploadUrl = await adapter.signPutObject({
        bucket,
        key: objectKey,
        contentType: request.contentType,
        contentLength: request.size,
        expiresIn: PRESIGNED_URL_EXPIRES_SECONDS,
      });

      return {
        uploadUrl,
        objectKey,
        expiresIn: PRESIGNED_URL_EXPIRES_SECONDS,
        method: "PUT",
      };
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Presign failure";
      console.error(`[s3] Failed to generate upload URL: ${message}`);
      throw new ApiError(
        503,
        "Unable to generate upload URL at this time.",
        "S3_SIGNING_FAILED"
      );
    }
  }

  async function verifyScopedImageObject(
    cognitoSub: string,
    folder: "food-listings" | "rescue-proofs",
    ownerLabel: string,
    objectKey: string
  ): Promise<VerifiedS3ObjectMetadata> {
    assertOwnedScopedObjectKey(objectKey, cognitoSub, folder, ownerLabel);
    const { bucket, adapter } = requireS3Context();

    let head: {
      contentType?: string;
      contentLength?: number;
      lastModified?: Date;
    };

    try {
      head = await adapter.headObject({ bucket, key: objectKey });
    } catch (error: unknown) {
      if (isS3NotFoundError(error)) {
        throw new ApiError(
          400,
          "Uploaded image object does not exist in storage.",
          "S3_OBJECT_NOT_FOUND"
        );
      }
      const message =
        error instanceof Error ? error.message : "HeadObject failure";
      console.error(`[s3] Failed to verify uploaded object: ${message}`);
      throw new ApiError(
        502,
        "Unable to verify uploaded image object.",
        "S3_VERIFICATION_FAILED"
      );
    }

    const contentType = head.contentType?.split(";")[0]?.trim().toLowerCase();
    if (!contentType || !isAllowedMimeType(contentType)) {
      throw new ApiError(
        400,
        "Uploaded object content type is not an allowed image format (JPEG, PNG, WebP).",
        "INVALID_S3_OBJECT_TYPE"
      );
    }

    const size = head.contentLength;
    if (
      typeof size !== "number" ||
      !Number.isFinite(size) ||
      size <= 0 ||
      size > MAX_IMAGE_SIZE_BYTES
    ) {
      throw new ApiError(
        400,
        "Uploaded object size must be between 1 byte and 5 MB.",
        "INVALID_S3_OBJECT_SIZE"
      );
    }

    return {
      objectKey,
      contentType,
      size,
      uploadedAt: head.lastModified ?? new Date(),
    };
  }

  return {
    getBucketName(): string {
      return requireS3Context().bucket;
    },

    async createPresignedUploadUrl({
      cognitoSub,
      request,
    }): Promise<PresignedUploadResponse> {
      return signUploadForFolder(cognitoSub, "food-listings", request);
    },

    async verifyDonorImageObject({
      cognitoSub,
      objectKey,
    }): Promise<VerifiedS3ObjectMetadata> {
      return verifyScopedImageObject(
        cognitoSub,
        "food-listings",
        "donor",
        objectKey
      );
    },

    async createPresignedRescueProofUploadUrl({
      cognitoSub,
      request,
    }): Promise<PresignedUploadResponse> {
      return signUploadForFolder(cognitoSub, "rescue-proofs", request);
    },

    async verifyRescueProofImageObject({
      cognitoSub,
      objectKey,
    }): Promise<VerifiedS3ObjectMetadata> {
      return verifyScopedImageObject(
        cognitoSub,
        "rescue-proofs",
        "user",
        objectKey
      );
    },

    async createPresignedAiAudioUploadUrl({
      cognitoSub,
      request,
    }): Promise<PresignedUploadResponse> {
      const { bucket, adapter } = requireS3Context();
      const objectKey = generateAiAudioObjectKey(
        cognitoSub,
        request.fileName,
        request.contentType
      );

      try {
        const uploadUrl = await adapter.signPutObject({
          bucket,
          key: objectKey,
          contentType: request.contentType,
          contentLength: request.size,
          expiresIn: PRESIGNED_URL_EXPIRES_SECONDS,
        });

        return {
          uploadUrl,
          objectKey,
          expiresIn: PRESIGNED_URL_EXPIRES_SECONDS,
          method: "PUT",
        };
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Presign failure";
        console.error(`[s3] Failed to generate audio upload URL: ${message}`);
        throw new ApiError(
          503,
          "Unable to generate audio upload URL at this time.",
          "S3_SIGNING_FAILED"
        );
      }
    },

    async verifyDonorAudioObject({
      cognitoSub,
      objectKey,
      maxBytes = MAX_AUDIO_SIZE_BYTES,
    }): Promise<VerifiedS3AudioMetadata> {
      assertOwnedAiAudioObjectKey(objectKey, cognitoSub);
      const { bucket, adapter } = requireS3Context();

      let head: {
        contentType?: string;
        contentLength?: number;
        lastModified?: Date;
      };

      try {
        head = await adapter.headObject({ bucket, key: objectKey });
      } catch (error: unknown) {
        if (isS3NotFoundError(error)) {
          throw new ApiError(
            400,
            "Uploaded audio object does not exist in storage.",
            "S3_OBJECT_NOT_FOUND"
          );
        }
        const message =
          error instanceof Error ? error.message : "HeadObject failure";
        console.error(`[s3] Failed to verify uploaded audio: ${message}`);
        throw new ApiError(
          502,
          "Unable to verify uploaded audio object.",
          "S3_VERIFICATION_FAILED"
        );
      }

      const contentType = head.contentType?.split(";")[0]?.trim().toLowerCase();
      if (!contentType || !isAllowedAudioMimeType(contentType)) {
        throw new ApiError(
          400,
          "Uploaded audio object content type is not supported (WebM, MP4, MP3, WAV, OGG).",
          "INVALID_S3_OBJECT_TYPE"
        );
      }

      const size = head.contentLength;
      if (
        typeof size !== "number" ||
        !Number.isFinite(size) ||
        size <= 0 ||
        size > maxBytes
      ) {
        throw new ApiError(
          400,
          `Uploaded audio object size must be between 1 byte and ${maxBytes} bytes.`,
          "INVALID_S3_OBJECT_SIZE"
        );
      }

      return {
        objectKey,
        contentType,
        size,
        uploadedAt: head.lastModified ?? new Date(),
      };
    },

    async createPresignedReadUrl(objectKey: string): Promise<{
      url: string;
      expiresIn: number;
    }> {
      const { bucket, adapter } = requireS3Context();

      try {
        const url = await adapter.signGetObject({
          bucket,
          key: objectKey,
          expiresIn: PRESIGNED_URL_EXPIRES_SECONDS,
        });

        return {
          url,
          expiresIn: PRESIGNED_URL_EXPIRES_SECONDS,
        };
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Presign GET failure";
        console.error(`[s3] Failed to generate read URL: ${message}`);
        throw new ApiError(
          503,
          "Unable to generate image access URL at this time.",
          "S3_SIGNING_FAILED"
        );
      }
    },

    async getObjectBytes(objectKey: string): Promise<Uint8Array> {
      const { bucket, adapter } = requireS3Context();
      if (!adapter.getObjectBytes) {
        throw new ApiError(
          503,
          "Object byte retrieval is unavailable in the current storage adapter.",
          "S3_READ_UNAVAILABLE"
        );
      }

      try {
        return await adapter.getObjectBytes({ bucket, key: objectKey });
      } catch (error: unknown) {
        if (error instanceof ApiError) throw error;
        if (isS3NotFoundError(error)) {
          throw new ApiError(
            400,
            "S3 object does not exist in storage.",
            "S3_OBJECT_NOT_FOUND"
          );
        }
        const message =
          error instanceof Error ? error.message : "GetObject failure";
        console.error(`[s3] Failed to read object bytes: ${message}`);
        throw new ApiError(
          502,
          "Unable to read object from storage.",
          "S3_READ_FAILED"
        );
      }
    },

    async deleteObject(objectKey: string): Promise<void> {
      const { bucket, adapter } = requireS3Context();
      if (!adapter.deleteObject) {
        throw new ApiError(
          503,
          "Object deletion is unavailable in the current storage adapter.",
          "S3_DELETE_UNAVAILABLE"
        );
      }

      try {
        await adapter.deleteObject({ bucket, key: objectKey });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "DeleteObject failure";
        console.error(`[s3] Failed to delete temporary S3 object: ${message}`);
        throw new ApiError(
          502,
          "Unable to delete temporary storage object.",
          "S3_DELETE_FAILED"
        );
      }
    },
  };
}

export const defaultObjectStorageService: ObjectStorageService =
  createS3ObjectStorageService();
