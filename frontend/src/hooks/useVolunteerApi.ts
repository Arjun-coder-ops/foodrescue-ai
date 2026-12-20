import { useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  createVolunteerApiClient,
  type VolunteerApiClient,
} from "@/services/volunteer-api";

export function useVolunteerApi(): VolunteerApiClient {
  const { getAccessToken, refreshSession } = useAuth();

  return useMemo(
    () =>
      createVolunteerApiClient({
        getAccessToken,
        onUnauthorized: () => {
          void refreshSession();
        },
      }),
    [getAccessToken, refreshSession]
  );
}
