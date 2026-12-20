import { AuthApiError, type AuthApiClient } from "@/services/auth-api";
import {
  executeAuthorizedApiRequest,
  formatDonorApiError,
  uploadImageWithPresignedEndpoint,
  type ImageUploadStage,
  type UploadableImageFile,
} from "@/services/donor-api";
import type { BackendPaginationMeta } from "@/types/donor";
import type {
  AcceptOfferResponse,
  BackendNgoOfferView,
  BackendNotification,
  BackendPublicFoodRescue,
  BackendPublicNgoProfile,
  BackendRescueStatus,
  CancelRescueResponse,
  DeliveryOtpRegeneratedResponse,
  DeliveryOtpResponse,
  NgoVisibleOfferStatus,
  PaginatedNgoOffersResponse,
  PaginatedNgosResponse,
  PaginatedRescuesResponse,
  PaginatedVolunteersResponse,
  ParticipantRescueDetailsResponse,
  RegisterBackendNgoInput,
  RejectOfferResponse,
  RescueProofUrlsResponse,
  UpdateBackendNgoProfileInput,
  VerifyDeliveryResponse,
} from "@/types/ngo-api";

export const formatBackendApiError = formatDonorApiError;

export interface NgoApiClientDependencies {
  getAccessToken: () => Promise<string | null>;
  authApiClient?: AuthApiClient;
  fetchImpl?: typeof fetch;
  onUnauthorized?: () => void;
}

export interface NgoApiClient {
  // NGO profile & verification
  getMyProfile(): Promise<BackendPublicNgoProfile>;
  registerProfile(
    input: RegisterBackendNgoInput
  ): Promise<BackendPublicNgoProfile>;
  updateMyProfile(
    input: UpdateBackendNgoProfileInput
  ): Promise<BackendPublicNgoProfile>;
  submitForVerification(): Promise<BackendPublicNgoProfile>;
  listVerifiedNgos(params?: {
    page?: number;
    limit?: number;
    city?: string;
    district?: string;
    acceptingOnly?: boolean;
  }): Promise<PaginatedNgosResponse>;

  // NGO offers & matching responses
  listOffers(params?: {
    page?: number;
    limit?: number;
    status?: NgoVisibleOfferStatus;
  }): Promise<PaginatedNgoOffersResponse>;
  getOfferById(offerId: string): Promise<BackendNgoOfferView>;
  acceptOffer(offerId: string): Promise<AcceptOfferResponse>;
  rejectOffer(offerId: string): Promise<RejectOfferResponse>;

  // Eligible volunteer discovery & rescue dispatch
  listEligibleVolunteers(params?: {
    page?: number;
    limit?: number;
  }): Promise<PaginatedVolunteersResponse>;
  assignVolunteer(params: {
    offerId: string;
    volunteerId: string;
  }): Promise<{ rescue: BackendPublicFoodRescue }>;
  reassignVolunteer(params: {
    rescueId: string;
    volunteerId: string;
  }): Promise<{ rescue: BackendPublicFoodRescue }>;
  listNgoRescues(params?: {
    page?: number;
    limit?: number;
    status?: BackendRescueStatus;
  }): Promise<PaginatedRescuesResponse>;
  getRescueDetails(
    rescueId: string
  ): Promise<ParticipantRescueDetailsResponse>;

  // Delivery OTP, proof images & cancellation
  getDeliveryOtp(rescueId: string): Promise<DeliveryOtpResponse>;
  regenerateDeliveryOtp(
    rescueId: string
  ): Promise<DeliveryOtpRegeneratedResponse>;
  verifyDeliveryOtp(params: {
    rescueId: string;
    otp: string;
  }): Promise<VerifyDeliveryResponse>;
  uploadAndAttachDeliveryProof(params: {
    rescueId: string;
    file: File | UploadableImageFile;
    onStageChange?: (stage: ImageUploadStage, progress: number) => void;
    signal?: AbortSignal;
  }): Promise<{ rescue: BackendPublicFoodRescue }>;
  getProofUrls(rescueId: string): Promise<RescueProofUrlsResponse>;
  cancelRescue(params: {
    rescueId: string;
    reason: string;
  }): Promise<CancelRescueResponse>;

  // Notifications
  listNotifications(params?: {
    page?: number;
    limit?: number;
    unreadOnly?: boolean;
  }): Promise<{
    notifications: BackendNotification[];
    pagination: BackendPaginationMeta;
  }>;
  getUnreadNotificationCount(): Promise<{ unreadCount: number }>;
  markNotificationRead(notificationId: string): Promise<BackendNotification>;
  markAllNotificationsRead(): Promise<{ markedCount: number }>;
}

export function createNgoApiClient(
  deps: NgoApiClientDependencies
): NgoApiClient {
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

  return {
    async getMyProfile(): Promise<BackendPublicNgoProfile> {
      const data = await authorizedRequest<{ ngo: BackendPublicNgoProfile }>(
        "/ngos/profile/me",
        { method: "GET" }
      );
      if (!data?.ngo) {
        throw new AuthApiError(
          502,
          "INVALID_NGO_RESPONSE",
          "Backend did not return NGO profile details."
        );
      }
      return data.ngo;
    },

    async registerProfile(
      input: RegisterBackendNgoInput
    ): Promise<BackendPublicNgoProfile> {
      const data = await authorizedRequest<{ ngo: BackendPublicNgoProfile }>(
        "/ngos/profile",
        { method: "POST", body: input }
      );
      if (!data?.ngo) {
        throw new AuthApiError(
          502,
          "INVALID_NGO_RESPONSE",
          "Backend did not return registered NGO profile."
        );
      }
      return data.ngo;
    },

    async updateMyProfile(
      input: UpdateBackendNgoProfileInput
    ): Promise<BackendPublicNgoProfile> {
      const data = await authorizedRequest<{ ngo: BackendPublicNgoProfile }>(
        "/ngos/profile/me",
        { method: "PATCH", body: input }
      );
      if (!data?.ngo) {
        throw new AuthApiError(
          502,
          "INVALID_NGO_RESPONSE",
          "Backend did not return updated NGO profile."
        );
      }
      return data.ngo;
    },

    async submitForVerification(): Promise<BackendPublicNgoProfile> {
      const data = await authorizedRequest<{ ngo: BackendPublicNgoProfile }>(
        "/ngos/profile/submit",
        { method: "POST" }
      );
      if (!data?.ngo) {
        throw new AuthApiError(
          502,
          "INVALID_NGO_RESPONSE",
          "Backend did not return submitted NGO profile."
        );
      }
      return data.ngo;
    },

    async listVerifiedNgos(params = {}): Promise<PaginatedNgosResponse> {
      const search = new URLSearchParams();
      if (params.page !== undefined) search.set("page", String(params.page));
      if (params.limit !== undefined) search.set("limit", String(params.limit));
      if (params.city) search.set("city", params.city);
      if (params.district) search.set("district", params.district);
      if (params.acceptingOnly !== undefined) {
        search.set("acceptingOnly", String(params.acceptingOnly));
      }
      const q = search.toString();
      return authorizedRequest<PaginatedNgosResponse>(
        q ? `/ngos/verified?${q}` : "/ngos/verified",
        { method: "GET" }
      );
    },

    async listOffers(params = {}): Promise<PaginatedNgoOffersResponse> {
      const search = new URLSearchParams();
      if (params.page !== undefined) search.set("page", String(params.page));
      if (params.limit !== undefined) search.set("limit", String(params.limit));
      if (params.status !== undefined) search.set("status", params.status);
      const q = search.toString();
      return authorizedRequest<PaginatedNgoOffersResponse>(
        q ? `/ngos/offers?${q}` : "/ngos/offers",
        { method: "GET" }
      );
    },

    async getOfferById(offerId: string): Promise<BackendNgoOfferView> {
      const data = await authorizedRequest<{ offer: BackendNgoOfferView }>(
        `/ngos/offers/${encodeURIComponent(offerId)}`,
        { method: "GET" }
      );
      if (!data?.offer) {
        throw new AuthApiError(
          502,
          "INVALID_OFFER_RESPONSE",
          "Backend did not return NGO offer details."
        );
      }
      return data.offer;
    },

    async acceptOffer(offerId: string): Promise<AcceptOfferResponse> {
      return authorizedRequest<AcceptOfferResponse>(
        `/ngos/offers/${encodeURIComponent(offerId)}/accept`,
        { method: "POST" }
      );
    },

    async rejectOffer(offerId: string): Promise<RejectOfferResponse> {
      return authorizedRequest<RejectOfferResponse>(
        `/ngos/offers/${encodeURIComponent(offerId)}/reject`,
        { method: "POST" }
      );
    },

    async listEligibleVolunteers(
      params = {}
    ): Promise<PaginatedVolunteersResponse> {
      const search = new URLSearchParams();
      if (params.page !== undefined) search.set("page", String(params.page));
      if (params.limit !== undefined) search.set("limit", String(params.limit));
      const q = search.toString();
      return authorizedRequest<PaginatedVolunteersResponse>(
        q ? `/ngos/volunteers/eligible?${q}` : "/ngos/volunteers/eligible",
        { method: "GET" }
      );
    },

    async assignVolunteer(params: {
      offerId: string;
      volunteerId: string;
    }): Promise<{ rescue: BackendPublicFoodRescue }> {
      return authorizedRequest<{ rescue: BackendPublicFoodRescue }>("/rescues", {
        method: "POST",
        body: params,
      });
    },

    async reassignVolunteer(params: {
      rescueId: string;
      volunteerId: string;
    }): Promise<{ rescue: BackendPublicFoodRescue }> {
      return authorizedRequest<{ rescue: BackendPublicFoodRescue }>(
        `/rescues/${encodeURIComponent(params.rescueId)}/reassign`,
        {
          method: "PATCH",
          body: { volunteerId: params.volunteerId },
        }
      );
    },

    async listNgoRescues(params = {}): Promise<PaginatedRescuesResponse> {
      const search = new URLSearchParams();
      if (params.page !== undefined) search.set("page", String(params.page));
      if (params.limit !== undefined) search.set("limit", String(params.limit));
      if (params.status !== undefined) search.set("status", params.status);
      const q = search.toString();
      return authorizedRequest<PaginatedRescuesResponse>(
        q ? `/rescues/ngo?${q}` : "/rescues/ngo",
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

    async getDeliveryOtp(rescueId: string): Promise<DeliveryOtpResponse> {
      return authorizedRequest<DeliveryOtpResponse>(
        `/rescues/${encodeURIComponent(rescueId)}/delivery-otp`,
        { method: "GET" }
      );
    },

    async regenerateDeliveryOtp(
      rescueId: string
    ): Promise<DeliveryOtpRegeneratedResponse> {
      return authorizedRequest<DeliveryOtpRegeneratedResponse>(
        `/rescues/${encodeURIComponent(rescueId)}/delivery-otp/regenerate`,
        { method: "POST" }
      );
    },

    async verifyDeliveryOtp(params: {
      rescueId: string;
      otp: string;
    }): Promise<VerifyDeliveryResponse> {
      return authorizedRequest<VerifyDeliveryResponse>(
        `/rescues/${encodeURIComponent(params.rescueId)}/verify-delivery`,
        {
          method: "POST",
          body: { otp: params.otp },
        }
      );
    },

    async uploadAndAttachDeliveryProof(params: {
      rescueId: string;
      file: File | UploadableImageFile;
      onStageChange?: (stage: ImageUploadStage, progress: number) => void;
      signal?: AbortSignal;
    }): Promise<{ rescue: BackendPublicFoodRescue }> {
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

      return authorizedRequest<{ rescue: BackendPublicFoodRescue }>(
        `/rescues/${encodeURIComponent(params.rescueId)}/delivery-proof`,
        {
          method: "POST",
          body: { objectKey: uploaded.objectKey },
          signal: params.signal,
        }
      );
    },

    async getProofUrls(rescueId: string): Promise<RescueProofUrlsResponse> {
      return authorizedRequest<RescueProofUrlsResponse>(
        `/rescues/${encodeURIComponent(rescueId)}/proof-urls`,
        { method: "GET" }
      );
    },

    async cancelRescue(params: {
      rescueId: string;
      reason: string;
    }): Promise<CancelRescueResponse> {
      return authorizedRequest<CancelRescueResponse>(
        `/rescues/${encodeURIComponent(params.rescueId)}/cancel`,
        {
          method: "POST",
          body: { reason: params.reason },
        }
      );
    },

    async listNotifications(params = {}): Promise<{
      notifications: BackendNotification[];
      pagination: BackendPaginationMeta;
    }> {
      const search = new URLSearchParams();
      if (params.page !== undefined) search.set("page", String(params.page));
      if (params.limit !== undefined) search.set("limit", String(params.limit));
      if (params.unreadOnly !== undefined) {
        search.set("unreadOnly", String(params.unreadOnly));
      }
      const q = search.toString();
      const res = await authorizedRequest<{
        success: boolean;
        data: BackendNotification[];
        meta: BackendPaginationMeta;
      }>(q ? `/notifications?${q}` : "/notifications", { method: "GET" });

      return {
        notifications: Array.isArray(res?.data) ? res.data : [],
        pagination: res?.meta ?? {
          page: params.page ?? 1,
          limit: params.limit ?? 20,
          total: 0,
          totalPages: 0,
        },
      };
    },

    async getUnreadNotificationCount(): Promise<{ unreadCount: number }> {
      const res = await authorizedRequest<{
        success: boolean;
        data: { unreadCount: number };
      }>("/notifications/unread-count", { method: "GET" });
      return { unreadCount: res?.data?.unreadCount ?? 0 };
    },

    async markNotificationRead(
      notificationId: string
    ): Promise<BackendNotification> {
      const res = await authorizedRequest<{
        success: boolean;
        data: BackendNotification;
      }>(`/notifications/${encodeURIComponent(notificationId)}/read`, {
        method: "PATCH",
      });
      if (!res?.data) {
        throw new AuthApiError(
          502,
          "INVALID_NOTIFICATION_RESPONSE",
          "Backend did not return updated notification."
        );
      }
      return res.data;
    },

    async markAllNotificationsRead(): Promise<{ markedCount: number }> {
      const res = await authorizedRequest<{
        success: boolean;
        data: { markedCount: number };
      }>("/notifications/read-all", { method: "PATCH" });
      return { markedCount: res?.data?.markedCount ?? 0 };
    },
  };
}
