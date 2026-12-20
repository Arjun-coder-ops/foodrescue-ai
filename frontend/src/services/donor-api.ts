import {
  AuthApiError,
  defaultAuthApiClient,
  type AuthApiClient,
} from "@/services/auth-api";
import {
  ALLOWED_LISTING_IMAGE_MIME_TYPES,
  MAX_LISTING_IMAGE_SIZE_BYTES,
  type AllowedListingImageMimeType,
  type BackendFoodListing,
  type CreateBackendListingInput,
  type GetListingImagesResponse,
  type ListMyListingsParams,
  type ListMyListingsResponse,
  type PresignedUploadRequestPayload,
  type PresignedUploadResponsePayload,
  type UpdateBackendListingInput,
} from "@/types/donor";

const MIME_EXTENSIONS: Record<AllowedListingImageMimeType, readonly string[]> =
  {
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"],
    "image/webp": [".webp"],
  };

function getLowercaseExtension(fileName: string): string {
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === fileName.length - 1) return "";
  return fileName.slice(dotIdx).toLowerCase();
}

export function isAllowedListingImageMime(
  value: string
): value is AllowedListingImageMimeType {
  return (ALLOWED_LISTING_IMAGE_MIME_TYPES as readonly string[]).includes(
    value
  );
}

export function validateListingImageFile(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (!isAllowedListingImageMime(file.type)) {
    return "Unsupported file type. Upload a JPEG, PNG, or WebP photograph.";
  }

  if (file.size <= 0) {
    return "Selected image file is empty.";
  }

  if (file.size > MAX_LISTING_IMAGE_SIZE_BYTES) {
    return "Image exceeds the 5 MB upload limit. Choose a smaller photograph.";
  }

  if (
    !file.name ||
    file.name.includes("/") ||
    file.name.includes("\\") ||
    file.name.includes("..")
  ) {
    return "Invalid file name.";
  }

  const ext = getLowercaseExtension(file.name);
  const allowedExts = MIME_EXTENSIONS[file.type];
  if (!allowedExts.includes(ext)) {
    return `File extension must match ${file.type} (${allowedExts.join(", ")}).`;
  }

  return null;
}

export function formatDonorApiError(error: unknown): string {
  if (error instanceof AuthApiError) {
    if (Array.isArray(error.details) && error.details.length > 0) {
      const formattedIssues = error.details
        .map((item) => {
          if (item && typeof item === "object") {
            const path =
              "path" in item && typeof item.path === "string" ? item.path : "";
            const msg =
              "message" in item && typeof item.message === "string"
                ? item.message
                : "";
            if (path && msg) return `${path}: ${msg}`;
            if (msg) return msg;
          }
          return null;
        })
        .filter((v): v is string => Boolean(v));

      if (formattedIssues.length > 0) {
        return `${error.message} ${formattedIssues.join("; ")}`;
      }
    }
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unexpected error occurred while communicating with FoodRescue API.";
}

export interface UploadableImageFile {
  name: string;
  type: string;
  size: number;
  rawBody: BodyInit;
}

export type ImageUploadStage =
  | "requesting_url"
  | "uploading"
  | "uploaded"
  | "error";

export interface DonorApiClientDependencies {
  getAccessToken: () => Promise<string | null>;
  authApiClient?: AuthApiClient;
  fetchImpl?: typeof fetch;
  onUnauthorized?: () => void;
}

export interface DonorApiClient {
  listMyListings(params?: ListMyListingsParams): Promise<ListMyListingsResponse>;
  getMyListing(listingId: string): Promise<BackendFoodListing>;
  getMyListingImages(listingId: string): Promise<GetListingImagesResponse>;
  createListing(input: CreateBackendListingInput): Promise<BackendFoodListing>;
  updateMyListing(
    listingId: string,
    input: UpdateBackendListingInput
  ): Promise<BackendFoodListing>;
  cancelMyListing(listingId: string): Promise<BackendFoodListing>;
  createPresignedImageUpload(
    input: PresignedUploadRequestPayload
  ): Promise<PresignedUploadResponsePayload>;
  uploadListingImage(params: {
    file: File | UploadableImageFile;
    onStageChange?: (stage: ImageUploadStage, progress: number) => void;
    signal?: AbortSignal;
  }): Promise<{ objectKey: string; contentType: AllowedListingImageMimeType; size: number }>;
}

function toUploadableFile(file: File | UploadableImageFile): UploadableImageFile {
  if ("rawBody" in file) {
    return file;
  }
  return {
    name: file.name,
    type: file.type,
    size: file.size,
    rawBody: file,
  };
}

export async function executeAuthorizedApiRequest<T>(params: {
  path: string;
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  getAccessToken: () => Promise<string | null>;
  authApiClient?: AuthApiClient;
  onUnauthorized?: () => void;
}): Promise<T> {
  const accessToken = await params.getAccessToken();
  if (!accessToken) {
    params.onUnauthorized?.();
    throw new AuthApiError(
      401,
      "AUTH_REQUIRED",
      "Your session has expired. Please sign in again."
    );
  }

  const client = params.authApiClient ?? defaultAuthApiClient;
  try {
    return await client.authorizedFetch<T>(params.path, {
      method: params.method,
      body: params.body,
      signal: params.signal,
      accessToken,
    });
  } catch (error: unknown) {
    if (error instanceof AuthApiError && error.status === 401) {
      params.onUnauthorized?.();
    }
    throw error;
  }
}

export async function uploadImageWithPresignedEndpoint(params: {
  presignPath: string;
  file: File | UploadableImageFile;
  getAccessToken: () => Promise<string | null>;
  authApiClient?: AuthApiClient;
  fetchImpl?: typeof fetch;
  onUnauthorized?: () => void;
  onStageChange?: (stage: ImageUploadStage, progress: number) => void;
  signal?: AbortSignal;
}): Promise<{
  objectKey: string;
  contentType: AllowedListingImageMimeType;
  size: number;
}> {
  const uploadable = toUploadableFile(params.file);
  const validationError = validateListingImageFile(uploadable);
  if (validationError) {
    params.onStageChange?.("error", 0);
    throw new AuthApiError(400, "INVALID_IMAGE_FILE", validationError);
  }

  const contentType = uploadable.type as AllowedListingImageMimeType;
  const fetchImpl = params.fetchImpl ?? fetch;

  try {
    params.onStageChange?.("requesting_url", 20);
    const presigned =
      await executeAuthorizedApiRequest<PresignedUploadResponsePayload>({
        path: params.presignPath,
        method: "POST",
        body: {
          fileName: uploadable.name,
          contentType,
          size: uploadable.size,
        },
        signal: params.signal,
        getAccessToken: params.getAccessToken,
        authApiClient: params.authApiClient,
        onUnauthorized: params.onUnauthorized,
      });

    if (!presigned?.uploadUrl || !presigned?.objectKey || presigned.method !== "PUT") {
      params.onStageChange?.("error", 0);
      throw new AuthApiError(
        502,
        "INVALID_UPLOAD_RESPONSE",
        "Backend returned an incomplete S3 presigned upload response."
      );
    }

    params.onStageChange?.("uploading", 60);
    const s3Response = await fetchImpl(presigned.uploadUrl, {
      method: presigned.method,
      headers: {
        "Content-Type": contentType,
      },
      body: uploadable.rawBody,
      signal: params.signal,
    });

    if (!s3Response.ok) {
      params.onStageChange?.("error", 0);
      throw new AuthApiError(
        s3Response.status || 502,
        "S3_UPLOAD_FAILED",
        `Direct S3 image upload failed (${s3Response.status}). Ensure S3 bucket CORS allows PUT requests from this origin.`
      );
    }

    params.onStageChange?.("uploaded", 100);
    return {
      objectKey: presigned.objectKey,
      contentType,
      size: uploadable.size,
    };
  } catch (error: unknown) {
    params.onStageChange?.("error", 0);
    if (error instanceof AuthApiError) {
      throw error;
    }
    throw new AuthApiError(
      502,
      "S3_UPLOAD_NETWORK_ERROR",
      "Failed to upload photograph directly to storage. Please retry."
    );
  }
}

export function createDonorApiClient(
  deps: DonorApiClientDependencies
): DonorApiClient {
  async function authorizedRequest<T>(
    path: string,
    options: {
      method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    return executeAuthorizedApiRequest<T>({
      path,
      ...options,
      getAccessToken: deps.getAccessToken,
      authApiClient: deps.authApiClient,
      onUnauthorized: deps.onUnauthorized,
    });
  }

  async function createPresignedImageUpload(
    input: PresignedUploadRequestPayload
  ): Promise<PresignedUploadResponsePayload> {
    const data = await authorizedRequest<PresignedUploadResponsePayload>(
      "/uploads/presigned-url",
      {
        method: "POST",
        body: input,
      }
    );

    if (!data?.uploadUrl || !data?.objectKey || data.method !== "PUT") {
      throw new AuthApiError(
        502,
        "INVALID_UPLOAD_RESPONSE",
        "Backend returned an incomplete S3 presigned upload response."
      );
    }

    return data;
  }

  return {
    async listMyListings(
      params: ListMyListingsParams = {}
    ): Promise<ListMyListingsResponse> {
      const search = new URLSearchParams();
      if (params.page !== undefined) search.set("page", String(params.page));
      if (params.limit !== undefined) search.set("limit", String(params.limit));
      if (params.status !== undefined) search.set("status", params.status);

      const queryStr = search.toString();
      const path = queryStr ? `/listings/mine?${queryStr}` : "/listings/mine";

      return authorizedRequest<ListMyListingsResponse>(path, { method: "GET" });
    },

    async getMyListing(listingId: string): Promise<BackendFoodListing> {
      const data = await authorizedRequest<{ listing: BackendFoodListing }>(
        `/listings/${encodeURIComponent(listingId)}`,
        { method: "GET" }
      );
      if (!data?.listing) {
        throw new AuthApiError(
          502,
          "INVALID_LISTING_RESPONSE",
          "Backend did not return listing details."
        );
      }
      return data.listing;
    },

    async getMyListingImages(
      listingId: string
    ): Promise<GetListingImagesResponse> {
      const data = await authorizedRequest<GetListingImagesResponse>(
        `/listings/${encodeURIComponent(listingId)}/images`,
        { method: "GET" }
      );
      if (!data || !Array.isArray(data.images)) {
        throw new AuthApiError(
          502,
          "INVALID_IMAGES_RESPONSE",
          "Backend did not return listing images."
        );
      }
      return data;
    },

    async createListing(
      input: CreateBackendListingInput
    ): Promise<BackendFoodListing> {
      const data = await authorizedRequest<{ listing: BackendFoodListing }>(
        "/listings",
        {
          method: "POST",
          body: input,
        }
      );
      if (!data?.listing) {
        throw new AuthApiError(
          502,
          "INVALID_LISTING_RESPONSE",
          "Backend did not return the created listing."
        );
      }
      return data.listing;
    },

    async updateMyListing(
      listingId: string,
      input: UpdateBackendListingInput
    ): Promise<BackendFoodListing> {
      const data = await authorizedRequest<{ listing: BackendFoodListing }>(
        `/listings/${encodeURIComponent(listingId)}`,
        {
          method: "PATCH",
          body: input,
        }
      );
      if (!data?.listing) {
        throw new AuthApiError(
          502,
          "INVALID_LISTING_RESPONSE",
          "Backend did not return the updated listing."
        );
      }
      return data.listing;
    },

    async cancelMyListing(listingId: string): Promise<BackendFoodListing> {
      const data = await authorizedRequest<{ listing: BackendFoodListing }>(
        `/listings/${encodeURIComponent(listingId)}/cancel`,
        {
          method: "POST",
        }
      );
      if (!data?.listing) {
        throw new AuthApiError(
          502,
          "INVALID_LISTING_RESPONSE",
          "Backend did not return the cancelled listing."
        );
      }
      return data.listing;
    },

    createPresignedImageUpload,

    uploadListingImage({ file, onStageChange, signal }) {
      return uploadImageWithPresignedEndpoint({
        presignPath: "/uploads/presigned-url",
        file,
        getAccessToken: deps.getAccessToken,
        authApiClient: deps.authApiClient,
        fetchImpl: deps.fetchImpl,
        onUnauthorized: deps.onUnauthorized,
        onStageChange,
        signal,
      });
    },
  };
}
