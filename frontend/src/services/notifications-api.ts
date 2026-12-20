import { AuthApiError, type AuthApiClient } from "@/services/auth-api";
import { executeAuthorizedApiRequest } from "@/services/donor-api";
import type { BackendPaginationMeta } from "@/types/donor";
import type { BackendNotification } from "@/types/ngo-api";

export interface NotificationApiClientDependencies {
  getAccessToken: () => Promise<string | null>;
  authApiClient?: AuthApiClient;
  onUnauthorized?: () => void;
}

export interface NotificationApiClient {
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

export function createNotificationApiClient(
  deps: NotificationApiClientDependencies
): NotificationApiClient {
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
