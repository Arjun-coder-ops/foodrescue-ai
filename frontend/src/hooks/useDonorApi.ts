import { useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  createDonorApiClient,
  type DonorApiClient,
} from "@/services/donor-api";

export function useDonorApi(): DonorApiClient {
  const { getAccessToken, refreshSession } = useAuth();

  return useMemo(
    () =>
      createDonorApiClient({
        getAccessToken,
        onUnauthorized: () => {
          void refreshSession();
        },
      }),
    [getAccessToken, refreshSession]
  );
}
