import { useEffect, useState } from "react";
import { Loader2, RefreshCw, Truck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatBackendApiError,
  type NgoApiClient,
} from "@/services/ngo-api";
import type {
  BackendPublicFoodRescue,
  EligibleVolunteerSummary,
} from "@/types/ngo-api";

export interface NgoVolunteerAssignCardProps {
  readonly ngoApi: NgoApiClient;
  readonly offerId: string;
  readonly preloadedVolunteers?: EligibleVolunteerSummary[];
  readonly onAssigned: (rescue: BackendPublicFoodRescue) => void;
}

export function NgoVolunteerAssignCard({
  ngoApi,
  offerId,
  preloadedVolunteers,
  onAssigned,
}: NgoVolunteerAssignCardProps) {
  const [volunteers, setVolunteers] = useState<EligibleVolunteerSummary[]>(
    preloadedVolunteers ?? []
  );
  const [loading, setLoading] = useState(!preloadedVolunteers);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedVolunteerId, setSelectedVolunteerId] = useState<string>(
    preloadedVolunteers?.[0]?.id ?? ""
  );
  const [assigning, setAssigning] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (preloadedVolunteers) return;
    let cancelled = false;
    async function loadEligible() {
      try {
        const res = await ngoApi.listEligibleVolunteers({
          page: 1,
          limit: 50,
        });
        if (cancelled) return;
        setVolunteers(res.volunteers);
        setSelectedVolunteerId((prev) =>
          prev && res.volunteers.some((v) => v.id === prev)
            ? prev
            : (res.volunteers[0]?.id ?? "")
        );
        setLoadError(null);
      } catch (error: unknown) {
        if (!cancelled) {
          setLoadError(formatBackendApiError(error));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void loadEligible();
    return () => {
      cancelled = true;
    };
  }, [ngoApi, preloadedVolunteers, reloadNonce]);

  const handleAssign = async () => {
    if (!selectedVolunteerId || assigning) return;
    setAssigning(true);
    try {
      const result = await ngoApi.assignVolunteer({
        offerId,
        volunteerId: selectedVolunteerId,
      });
      toast.success("Volunteer assigned to rescue");
      onAssigned(result.rescue);
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
    } finally {
      setAssigning(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-2 rounded-lg border border-border p-4">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }

  if (loadError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Unable to load eligible volunteers</AlertTitle>
        <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <span>{loadError}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              setLoadError(null);
              setReloadNonce((n) => n + 1);
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (volunteers.length === 0) {
    return (
      <Alert>
        <AlertTitle>No active volunteers available</AlertTitle>
        <AlertDescription>
          No active users with the volunteer role were returned by{" "}
          <code>/ngos/volunteers/eligible</code>.
        </AlertDescription>
      </Alert>
    );
  }

  const activeVol = volunteers.find((v) => v.id === selectedVolunteerId);

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
        <UserCheck className="h-4 w-4 text-forest" aria-hidden="true" />
        <span>Assign an active volunteer for pickup</span>
      </div>

      <Select
        value={selectedVolunteerId}
        onValueChange={(v) => {
          if (v) setSelectedVolunteerId(v);
        }}
      >
        <SelectTrigger aria-label="Select eligible volunteer">
          <span>
            {activeVol
              ? `${activeVol.fullName}${activeVol.phoneNumber ? ` (${activeVol.phoneNumber})` : ""}`
              : "Choose volunteer"}
          </span>
        </SelectTrigger>
        <SelectContent>
          {volunteers.map((v) => (
            <SelectItem key={v.id} value={v.id}>
              {v.fullName}
              {v.phoneNumber ? ` · ${v.phoneNumber}` : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Button
        type="button"
        size="sm"
        className="w-full"
        disabled={!selectedVolunteerId || assigning}
        onClick={() => void handleAssign()}
      >
        {assigning ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Assigning volunteer...</span>
          </>
        ) : (
          <>
            <Truck className="h-4 w-4" aria-hidden="true" />
            <span>Assign Volunteer &amp; Generate OTPs</span>
          </>
        )}
      </Button>
    </div>
  );
}
