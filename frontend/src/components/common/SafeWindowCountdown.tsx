import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { BackendListingStatus } from "@/types/donor";
import type { ListingStatus } from "@/types";

export interface SafeWindowCountdownProps {
  readonly expiresAt: string;
  readonly status?: ListingStatus | BackendListingStatus;
}

function computeRemainingSeconds(expiresAt: string): number {
  const targetMs = new Date(expiresAt).getTime();
  if (Number.isNaN(targetMs)) return 0;
  return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
}

/**
 * Live safe-use deadline pill showing remaining hh:mm:ss or explicit expired/rescued state.
 */
export function SafeWindowCountdown({
  expiresAt,
  status,
}: SafeWindowCountdownProps) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    computeRemainingSeconds(expiresAt)
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsLeft(computeRemainingSeconds(expiresAt));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [expiresAt]);

  if (status === "rescued" || status === "collected") {
    return (
      <Badge variant="success" className="font-mono tabular-nums">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        <span>{status === "collected" ? "Collected" : "Rescued on time"}</span>
      </Badge>
    );
  }

  if (status === "cancelled") {
    return (
      <Badge variant="outline" className="font-mono tabular-nums">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        <span>Listing cancelled</span>
      </Badge>
    );
  }

  if (status === "expired" || secondsLeft <= 0) {
    return (
      <Badge variant="destructive" className="font-mono tabular-nums">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        <span>Safe window expired</span>
      </Badge>
    );
  }

  const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, "0");
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const isUrgent = secondsLeft <= 3600;

  return (
    <Badge
      variant={isUrgent ? "warning" : "secondary"}
      className="font-mono tabular-nums"
    >
      <Clock className="h-3 w-3" aria-hidden="true" />
      <span>
        {hrs}h {mins}m {secs}s left
      </span>
    </Badge>
  );
}
