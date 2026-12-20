import { useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  createNgoApiClient,
  type NgoApiClient,
} from "@/services/ngo-api";

export function useNgoApi(): NgoApiClient {
  const { getAccessToken, refreshSession } = useAuth();

  return useMemo(
    () =>
      createNgoApiClient({
        getAccessToken,
        onUnauthorized: () => {
          void refreshSession();
        },
      }),
    [getAccessToken, refreshSession]
  );
}
