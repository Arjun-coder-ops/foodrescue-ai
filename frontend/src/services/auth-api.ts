import { frontendEnv } from "@/config/env";
import type { AuthenticatedUserProfile } from "@/types/auth";

export class AuthApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface AuthorizedFetchOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  accessToken: string | null;
  signal?: AbortSignal;
}

export interface AuthApiClient {
  fetchCurrentUser(accessToken: string): Promise<AuthenticatedUserProfile>;
  authorizedFetch<T>(
    path: string,
    options: AuthorizedFetchOptions
  ): Promise<T>;
}

export function createAuthApiClient(options?: {
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): AuthApiClient {
  const apiBaseUrl = (options?.apiBaseUrl ?? frontendEnv.apiBaseUrl).replace(
    /\/+$/,
    ""
  );
  const fetchImpl = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 15_000;

  async function authorizedFetch<T>(
    path: string,
    reqOptions: AuthorizedFetchOptions
  ): Promise<T> {
    if (!reqOptions.accessToken) {
      throw new AuthApiError(
        401,
        "AUTH_REQUIRED",
        "An active Cognito access token is required."
      );
    }

    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

    const headers: Record<string, string> = {
      Authorization: `Bearer ${reqOptions.accessToken}`,
      Accept: "application/json",
    };

    if (reqOptions.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const normalizedPath = path.startsWith("/") ? path : `/${path}`;

    try {
      const response = await fetchImpl(`${apiBaseUrl}${normalizedPath}`, {
        method: reqOptions.method ?? "GET",
        headers,
        body:
          reqOptions.body !== undefined
            ? JSON.stringify(reqOptions.body)
            : undefined,
        signal: reqOptions.signal ?? controller.signal,
      });

      const contentType = response.headers.get("content-type") ?? "";
      const isJson = contentType.includes("application/json");
      const payload = isJson
        ? ((await response.json()) as Record<string, unknown>)
        : null;

      if (!response.ok) {
        const errObj = payload?.error as
          | { code?: string; message?: string; details?: unknown }
          | undefined;
        throw new AuthApiError(
          response.status,
          errObj?.code ?? `HTTP_${response.status}`,
          errObj?.message ??
            `Request failed with status ${response.status}.`,
          errObj?.details
        );
      }

      return payload as T;
    } catch (error: unknown) {
      if (error instanceof AuthApiError) {
        throw error;
      }
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new AuthApiError(
          408,
          "REQUEST_TIMEOUT",
          "Authentication request timed out. Please try again."
        );
      }
      throw new AuthApiError(
        503,
        "NETWORK_ERROR",
        "Unable to reach FoodRescue backend API."
      );
    } finally {
      globalThis.clearTimeout(timer);
    }
  }

  return {
    authorizedFetch,

    async fetchCurrentUser(
      accessToken: string
    ): Promise<AuthenticatedUserProfile> {
      const response = await authorizedFetch<{
        user?: AuthenticatedUserProfile;
      }>("/auth/me", {
        method: "GET",
        accessToken,
      });

      if (!response || !response.user) {
        throw new AuthApiError(
          502,
          "INVALID_AUTH_RESPONSE",
          "Backend did not return an authenticated user profile."
        );
      }

      return response.user;
    },
  };
}

export const defaultAuthApiClient: AuthApiClient = createAuthApiClient();
