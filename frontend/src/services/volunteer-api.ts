import { type AuthApiClient } from "@/services/auth-api";
import {
  executeAuthorizedApiRequest,
  formatDonorApiError,
  uploadImageWithPresignedEndpoint,
  type ImageUploadStage,
  type UploadableImageFile,
} from "@/services/donor-api";
import {
  createNotificationApiClient,
  type NotificationApiClient,
} from "@/services/notifications-api";
import type {
  AttachRescueProofResponse,
  ListVolunteerRescuesParams,
  PaginatedRescuesResponse,
  ParticipantRescueDetailsResponse,
  RescueProofUrlsResponse,
  VerifyPickupOtpInput,
  VerifyPickupOtpResponse,
} from "@/types/volunteer";

export const formatVolunteerApiError = formatDonorApiError;

export interface VolunteerApiClientDependencies {
  getAccessToken: () => Promise<string | null>;
  authApiClient?: AuthApiClient;
  fetchImpl?: typeof fetch;
  onUnauthorized?: () => void;
}

export interface VolunteerApiClient extends NotificationApiClient {
  listVolunteerRescues(
    params?: ListVolunteerRescuesParams
  ): Promise<PaginatedRescuesResponse>;
  getRescueDetails(
    rescueId: string
  ): Promise<ParticipantRescueDetailsResponse>;
  verifyPickupOtp(input: VerifyPickupOtpInput): Promise<VerifyPickupOtpResponse>;
  uploadAndAttachPickupProof(params: {
    rescueId: string;
    file: File | UploadableImageFile;
    onStageChange?: (stage: ImageUploadStage, progress: number) => void;
    signal?: AbortSignal;
  }): Promise<AttachRescueProofResponse>;
  uploadAndAttachDeliveryProof(params: {
    rescueId: string;
    file: File | UploadableImageFile;
    onStageChange?: (stage: ImageUploadStage, progress: number) => void;
    signal?: AbortSignal;
  }): Promise<AttachRescueProofResponse>;
  getProofUrls(rescueId: string): Promise<RescueProofUrlsResponse>;
}

export function createVolunteerApiClient(
  deps: VolunteerApiClientDependencies
): VolunteerApiClient {
  const notificationClient = createNotificationApiClient(deps);

  function authorizedRequest<T>(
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

  async function uploadAndAttachProof(params: {
    proofEndpoint: "pickup-proof" | "delivery-proof";
    rescueId: string;
    file: File | UploadableImageFile;
    onStageChange?: (stage: ImageUploadStage, progress: number) => void;
    signal?: AbortSignal;
  }): Promise<AttachRescueProofResponse> {
    const uploaded = await uploadImageWithPresignedEndpoint({
      presignPath: "/uploads/rescue-proof-presigned-url",
      file: params.file,
      getAccessToken: deps.getAccessToken,
      authApiClient: deps.authApiClient,
      fetchImpl: deps.fetchImpl,
      onUnauthorized: deps.onUnauthorized,
      onStageChange: params.onStageChange,
      signal: params.signal,
    });

    return authorizedRequest<AttachRescueProofResponse>(
      `/rescues/${encodeURIComponent(params.rescueId)}/${params.proofEndpoint}`,
      {
        method: "POST",
        body: { objectKey: uploaded.objectKey },
        signal: params.signal,
      }
    );
  }

  return {
    async listVolunteerRescues(
      params = {}
    ): Promise<PaginatedRescuesResponse> {
      const search = new URLSearchParams();
      if (params.page !== undefined) search.set("page", String(params.page));
      if (params.limit !== undefined) search.set("limit", String(params.limit));
      if (params.status !== undefined) search.set("status", params.status);
      const q = search.toString();
      return authorizedRequest<PaginatedRescuesResponse>(
        q ? `/rescues/volunteer?${q}` : "/rescues/volunteer",
        { method: "GET" }
      );
    },

    async getRescueDetails(
      rescueId: string
    ): Promise<ParticipantRescueDetailsResponse> {
      return authorizedRequest<ParticipantRescueDetailsResponse>(
        `/rescues/${encodeURIComponent(rescueId)}`,
        { method: "GET" }
      );
    },

    async verifyPickupOtp({
      rescueId,
      otp,
    }: VerifyPickupOtpInput): Promise<VerifyPickupOtpResponse> {
      return authorizedRequest<VerifyPickupOtpResponse>(
        `/rescues/${encodeURIComponent(rescueId)}/verify-pickup`,
        {
          method: "POST",
          body: { otp },
        }
      );
    },

    uploadAndAttachPickupProof(params): Promise<AttachRescueProofResponse> {
      return uploadAndAttachProof({
        proofEndpoint: "pickup-proof",
        ...params,
      });
    },

    uploadAndAttachDeliveryProof(params): Promise<AttachRescueProofResponse> {
      return uploadAndAttachProof({
        proofEndpoint: "delivery-proof",
        ...params,
      });
    },

    async getProofUrls(rescueId: string): Promise<RescueProofUrlsResponse> {
      return authorizedRequest<RescueProofUrlsResponse>(
        `/rescues/${encodeURIComponent(rescueId)}/proof-urls`,
        { method: "GET" }
      );
    },

    ...notificationClient,
  };
}
