import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import { MetricTile, PageHeader, StatusBadge } from "@/components/common";
import { VolunteerRescueConsole } from "@/components/pickup/VolunteerRescueConsole";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useVolunteerApi } from "@/hooks/useVolunteerApi";
import { AuthApiError } from "@/services/auth-api";
import {
  formatVolunteerApiError,
  type VolunteerApiClient,
} from "@/services/volunteer-api";
import type { BackendPaginationMeta } from "@/types/donor";
import {
  BACKEND_RESCUE_STATUS_LABELS,
  type BackendPublicFoodRescue,
  type BackendRescueStatus,
  type ParticipantRescueDetailsResponse,
  type RescueProofUrlsResponse,
} from "@/types/volunteer";

type RescueFilterTab = "all" | BackendRescueStatus;
const VOLUNTEER_RESCUES_PAGE_LIMIT = 10;

const FILTER_OPTIONS: ReadonlyArray<{
  value: RescueFilterTab;
  label: string;
}> = [
  { value: "all", label: "All" },
  { value: "assigned", label: "Assigned" },
  { value: "in_transit", label: "In Transit" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export interface VolunteerPortalPageProps {
  readonly volunteerApi?: VolunteerApiClient;
}

export interface VolunteerPageStatusCounts {
  readonly assigned: number;
  readonly inTransit: number;
  readonly delivered: number;
  readonly cancelled: number;
}

/** Count rescue statuses strictly within the currently fetched page. */
export function computeVolunteerPageCounts(
  rescues: readonly BackendPublicFoodRescue[]
): VolunteerPageStatusCounts {
  let assigned = 0;
  let inTransit = 0;
  let delivered = 0;
  let cancelled = 0;

  for (const rescue of rescues) {
    if (rescue.status === "assigned") assigned += 1;
    else if (rescue.status === "in_transit") inTransit += 1;
    else if (rescue.status === "delivered") delivered += 1;
    else if (rescue.status === "cancelled") cancelled += 1;
  }

  return {
    assigned,
    inTransit,
    delivered,
    cancelled,
  };
}

function formatAssignedTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

/** Backend-integrated volunteer rescue hub with status filters, pagination, and rescue console. */
export function VolunteerPortalPage(props: VolunteerPortalPageProps = {}) {
  const defaultVolunteerApi = useVolunteerApi();
  const volunteerApi = props.volunteerApi ?? defaultVolunteerApi;

  const [statusTab, setStatusTab] = useState<RescueFilterTab>("all");
  const [page, setPage] = useState(1);

  const [rescues, setRescues] = useState<BackendPublicFoodRescue[]>([]);
  const [pagination, setPagination] = useState<BackendPaginationMeta>({
    page: 1,
    limit: VOLUNTEER_RESCUES_PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [selectedRescueId, setSelectedRescueId] = useState<string | null>(null);
  const [details, setDetails] =
    useState<ParticipantRescueDetailsResponse | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [detailsReloadNonce, setDetailsReloadNonce] = useState(0);

  const [proofUrls, setProofUrls] = useState<RescueProofUrlsResponse | null>(
    null
  );
  const [proofsLoading, setProofsLoading] = useState(false);
  const [proofsError, setProofsError] = useState<string | null>(null);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setReloadNonce((n) => n + 1);
  }, []);

  const refreshSelectedDetails = useCallback(() => {
    if (!selectedRescueId) return;
    setDetailsLoading(true);
    setDetailsError(null);
    setDetailsReloadNonce((n) => n + 1);
  }, [selectedRescueId]);

  const refreshSelectedProofUrls = useCallback(async () => {
    if (!selectedRescueId) return;
    setProofsLoading(true);
    setProofsError(null);
    try {
      const urlsRes = await volunteerApi.getProofUrls(selectedRescueId);
      setProofUrls(urlsRes);
    } catch (error: unknown) {
      if (error instanceof AuthApiError && error.status === 404) {
        setProofUrls(null);
      } else {
        setProofsError(formatVolunteerApiError(error));
      }
    } finally {
      setProofsLoading(false);
    }
  }, [selectedRescueId, volunteerApi]);

  useEffect(() => {
    let cancelled = false;

    async function loadVolunteerRescues() {
      try {
        const res = await volunteerApi.listVolunteerRescues({
          page,
          limit: VOLUNTEER_RESCUES_PAGE_LIMIT,
          status: statusTab === "all" ? undefined : statusTab,
        });
        if (cancelled) return;

        setRescues(res.rescues);
        setPagination(res.pagination);
        setLoadError(null);

        const nextSelectedId =
          selectedRescueId &&
          res.rescues.some((rescue) => rescue.id === selectedRescueId)
            ? selectedRescueId
            : (res.rescues[0]?.id ?? null);

        if (nextSelectedId !== selectedRescueId) {
          setSelectedRescueId(nextSelectedId);
          if (nextSelectedId) {
            setDetailsLoading(true);
            setDetailsError(null);
          } else {
            setDetails(null);
            setDetailsError(null);
            setDetailsLoading(false);
            setProofUrls(null);
            setProofsError(null);
          }
        } else if (!nextSelectedId) {
          setDetails(null);
          setDetailsError(null);
          setDetailsLoading(false);
          setProofUrls(null);
          setProofsError(null);
        }
      } catch (error: unknown) {
        if (!cancelled) {
          setLoadError(formatVolunteerApiError(error));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadVolunteerRescues();
    return () => {
      cancelled = true;
    };
  }, [page, reloadNonce, selectedRescueId, statusTab, volunteerApi]);

  useEffect(() => {
    if (!selectedRescueId) {
      return;
    }

    let cancelled = false;
    async function loadSelectedRescueDetails() {
      try {
        const detailRes = await volunteerApi.getRescueDetails(
          selectedRescueId!
        );
        if (cancelled) return;
        setDetails(detailRes);
        setDetailsError(null);

        if (
          detailRes.rescue.pickupProof ||
          detailRes.rescue.deliveryProof
        ) {
          setProofsLoading(true);
          setProofsError(null);
          try {
            const urlsRes = await volunteerApi.getProofUrls(selectedRescueId!);
            if (!cancelled) {
              setProofUrls(urlsRes);
            }
          } catch (error: unknown) {
            if (!cancelled) {
              if (error instanceof AuthApiError && error.status === 404) {
                setProofUrls(null);
              } else {
                setProofUrls(null);
                setProofsError(formatVolunteerApiError(error));
              }
            }
          } finally {
            if (!cancelled) {
              setProofsLoading(false);
            }
          }
        } else {
          setProofUrls(null);
          setProofsError(null);
          setProofsLoading(false);
        }
      } catch (error: unknown) {
        if (!cancelled) {
          setDetails(null);
          setDetailsError(formatVolunteerApiError(error));
          setProofUrls(null);
          setProofsError(null);
        }
      } finally {
        if (!cancelled) {
          setDetailsLoading(false);
        }
      }
    }

    void loadSelectedRescueDetails();
    return () => {
      cancelled = true;
    };
  }, [detailsReloadNonce, selectedRescueId, volunteerApi]);

  const pageCounts = useMemo(
    () => computeVolunteerPageCounts(rescues),
    [rescues]
  );

  const handleStatusTabChange = (nextTab: string) => {
    setStatusTab(nextTab as RescueFilterTab);
    setPage(1);
    setLoading(true);
    setLoadError(null);
  };

  const handleSelectRescue = (rescueId: string) => {
    if (rescueId === selectedRescueId) return;
    setSelectedRescueId(rescueId);
    setDetailsLoading(true);
    setDetailsError(null);
    setProofUrls(null);
    setProofsError(null);
  };

  const handleRescueUpdated = (updatedRescue: BackendPublicFoodRescue) => {
    setRescues((prev) =>
      prev.map((item) => (item.id === updatedRescue.id ? updatedRescue : item))
    );
    setDetails((prev) =>
      prev && prev.rescue.id === updatedRescue.id
        ? { ...prev, rescue: updatedRescue }
        : prev
    );
    triggerReload();
  };

  const handleProofUrlsUpdated = (nextUrls: RescueProofUrlsResponse | null) => {
    setProofUrls(nextUrls);
    setProofsError(null);
  };

  const totalMetricLabel =
    statusTab === "all"
      ? "Assigned rescues total"
      : `${BACKEND_RESCUE_STATUS_LABELS[statusTab]} total`;
  const totalMetricContext =
    statusTab === "all"
      ? "Total across all pages"
      : `Matching ${BACKEND_RESCUE_STATUS_LABELS[statusTab].toLowerCase()} across all pages`;

  return (
    <>
      <PageHeader
        title="Volunteer Rescue Hub"
        description="Manage assigned food rescues, verify donor pickup OTPs, and upload S3 pickup and delivery proof."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              triggerReload();
              refreshSelectedDetails();
            }}
            disabled={loading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        }
      />

      <section
        aria-label="Volunteer rescue page metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <MetricTile
          label={totalMetricLabel}
          value={loading ? "—" : String(pagination.total)}
          context={totalMetricContext}
          icon={PackageCheck}
        />
        <MetricTile
          label="Assigned (this page)"
          value={loading ? "—" : String(pageCounts.assigned)}
          context={`Page ${pagination.page} awaiting pickup`}
          icon={CalendarClock}
        />
        <MetricTile
          label="In transit (this page)"
          value={loading ? "—" : String(pageCounts.inTransit)}
          context={`Page ${pagination.page} active delivery`}
          icon={Truck}
        />
        <MetricTile
          label="Delivered (this page)"
          value={loading ? "—" : String(pageCounts.delivered)}
          context={`Page ${pagination.page} completed`}
          icon={ShieldCheck}
        />
        <MetricTile
          label="Cancelled (this page)"
          value={loading ? "—" : String(pageCounts.cancelled)}
          context={`Page ${pagination.page} cancelled`}
          icon={XCircle}
        />
      </section>

      <section aria-label="Volunteer rescue filter controls" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs value={statusTab} onValueChange={handleStatusTabChange}>
            <TabsList>
              {FILTER_OPTIONS.map((option) => (
                <TabsTrigger key={option.value} value={option.value}>
                  {option.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <p className="text-xs text-muted-foreground tabular-nums">
            Showing {rescues.length} on this page • {pagination.total} total
          </p>
        </div>

        {loadError ? (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Unable to load your assigned rescues</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{loadError}</span>
              <Button size="sm" variant="outline" onClick={triggerReload}>
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {loading ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-28 w-full rounded-xl" />
              ))}
            </div>
            <div className="lg:col-span-7">
              <Skeleton className="h-96 w-full rounded-xl" />
            </div>
          </div>
        ) : rescues.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <CheckCircle2
                className="h-8 w-8 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-medium text-foreground">
                  {statusTab === "all"
                    ? "No rescues assigned yet"
                    : `No ${BACKEND_RESCUE_STATUS_LABELS[statusTab].toLowerCase()} rescues found`}
                </h2>
                <p className="max-w-md text-sm text-muted-foreground">
                  {statusTab === "all"
                    ? "Verified NGOs assign volunteers after accepting a surplus food offer. Refresh to check for new dispatches."
                    : "Try switching to All or another status tab to review other assigned rescues."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {statusTab !== "all" ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleStatusTabChange("all")}
                  >
                    Show all rescues
                  </Button>
                ) : null}
                <Button variant="secondary" size="sm" onClick={triggerReload}>
                  Refresh list
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-medium">
                    Assigned rescues
                  </CardTitle>
                  <CardDescription>
                    Select a rescue to inspect pickup details, verify pickup OTP, or upload proofs.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {rescues.map((rescue) => {
                    const isSelected = rescue.id === selectedRescueId;
                    return (
                      <Button
                        key={rescue.id}
                        type="button"
                        variant={isSelected ? "secondary" : "outline"}
                        className={`h-auto w-full flex-col items-stretch justify-start gap-2 rounded-lg p-3.5 text-left whitespace-normal ${
                          isSelected
                            ? "border-forest/60 bg-sage-tint/50"
                            : "bg-card hover:bg-muted/40"
                        }`}
                        onClick={() => handleSelectRescue(rescue.id)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            Rescue #{rescue.id.slice(-6)}
                          </span>
                          <StatusBadge kind="pickup" status={rescue.status} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>
                            Assigned {formatAssignedTimestamp(rescue.assignedAt)}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline" className="text-[11px]">
                              {rescue.pickupOtpStatus.verifiedAt
                                ? "Pickup OTP verified"
                                : "Pickup OTP pending"}
                            </Badge>
                            {rescue.deliveryOtpStatus.verifiedAt ? (
                              <Badge variant="secondary" className="text-[11px]">
                                Delivery verified
                              </Badge>
                            ) : null}
                          </div>
                        </div>
                      </Button>
                    );
                  })}

                  <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      Page {pagination.page} of{" "}
                      {Math.max(1, pagination.totalPages)}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page <= 1 || loading}
                        onClick={() => {
                          setPage((p) => Math.max(1, p - 1));
                          setLoading(true);
                        }}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          page >= pagination.totalPages ||
                          pagination.totalPages === 0 ||
                          loading
                        }
                        onClick={() => {
                          setPage((p) => p + 1);
                          setLoading(true);
                        }}
                      >
                        Next
                        <ChevronRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-7">
              {detailsLoading ? (
                <Skeleton className="h-96 w-full rounded-xl" />
              ) : detailsError ? (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <AlertTitle>Unable to load rescue details</AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>{detailsError}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={refreshSelectedDetails}
                    >
                      Retry details
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : details ? (
                <VolunteerRescueConsole
                  details={details}
                  proofUrls={proofUrls}
                  proofsLoading={proofsLoading}
                  proofsError={proofsError}
                  volunteerApi={volunteerApi}
                  onRescueUpdated={handleRescueUpdated}
                  onProofUrlsUpdated={handleProofUrlsUpdated}
                  onRefreshDetails={refreshSelectedDetails}
                  onRefreshProofUrls={() => {
                    void refreshSelectedProofUrls();
                  }}
                />
              ) : (
                <Card>
                  <CardContent className="py-12 text-center text-sm text-muted-foreground">
                    Select a rescue from the list to open the volunteer operations console.
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
