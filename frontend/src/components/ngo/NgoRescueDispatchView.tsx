import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  ImagePlus,
  KeyRound,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Truck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  LinkButton,
  PageHeader,
  SafeWindowCountdown,
  StatusBadge,
} from "@/components/common";
import { NgoVolunteerAssignCard } from "@/components/ngo/NgoVolunteerAssignCard";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useNgoApi } from "@/hooks/useNgoApi";
import type { ImageUploadStage } from "@/services/donor-api";
import { AuthApiError } from "@/services/auth-api";
import { formatBackendApiError, type NgoApiClient } from "@/services/ngo-api";
import {
  BACKEND_QUANTITY_UNIT_LABELS,
  type BackendPaginationMeta,
} from "@/types/donor";
import {
  BACKEND_RESCUE_STATUS_LABELS,
  type BackendNgoOfferView,
  type BackendPublicFoodRescue,
  type BackendRescueStatus,
  type DeliveryOtpResponse,
  type EligibleVolunteerSummary,
  type ParticipantRescueDetailsResponse,
  type RescueProofUrlsResponse,
} from "@/types/ngo-api";

type RescueFilterTab = "all" | BackendRescueStatus;
const RESCUES_PAGE_LIMIT = 10;

export interface NgoRescueDispatchViewProps {
  readonly ngoApi?: NgoApiClient;
}

export function NgoRescueDispatchView(props: NgoRescueDispatchViewProps = {}) {
  const defaultNgoApi = useNgoApi();
  const ngoApi = props.ngoApi ?? defaultNgoApi;

  const [statusTab, setStatusTab] = useState<RescueFilterTab>("all");
  const [page, setPage] = useState(1);

  const [rescues, setRescues] = useState<BackendPublicFoodRescue[]>([]);
  const [pagination, setPagination] = useState<BackendPaginationMeta>({
    page: 1,
    limit: RESCUES_PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [acceptedOffers, setAcceptedOffers] = useState<BackendNgoOfferView[]>(
    []
  );
  const [volunteers, setVolunteers] = useState<EligibleVolunteerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [selectedRescueId, setSelectedRescueId] = useState<string | null>(null);
  const [details, setDetails] =
    useState<ParticipantRescueDetailsResponse | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  const [proofUrls, setProofUrls] = useState<RescueProofUrlsResponse | null>(
    null
  );
  const [brokenProofs, setBrokenProofs] = useState<Record<string, boolean>>({});

  const [deliveryOtpInfo, setDeliveryOtpInfo] =
    useState<DeliveryOtpResponse | null>(null);
  const [deliveryOtpNotice, setDeliveryOtpNotice] = useState<string | null>(
    null
  );
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCodeInput, setOtpCodeInput] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const [reassignVolunteerId, setReassignVolunteerId] = useState("");
  const [reassigning, setReassigning] = useState(false);

  const [proofUploadStage, setProofUploadStage] =
    useState<ImageUploadStage | null>(null);
  const [proofUploadProgress, setProofUploadProgress] = useState(0);
  const [proofUploadError, setProofUploadError] = useState<string | null>(null);
  const proofInputRef = useRef<HTMLInputElement | null>(null);

  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadNgoDispatchData() {
      try {
        const [rescuesRes, offersRes, volRes] = await Promise.all([
          ngoApi.listNgoRescues({
            page,
            limit: RESCUES_PAGE_LIMIT,
            status: statusTab === "all" ? undefined : statusTab,
          }),
          ngoApi.listOffers({ status: "accepted", page: 1, limit: 50 }),
          ngoApi.listEligibleVolunteers({ page: 1, limit: 50 }),
        ]);

        if (cancelled) return;
        setRescues(rescuesRes.rescues);
        setPagination(rescuesRes.pagination);
        setAcceptedOffers(offersRes.offers);
        setVolunteers(volRes.volunteers);
        setLoadError(null);

        setSelectedRescueId((prev) => {
          if (prev && rescuesRes.rescues.some((r) => r.id === prev)) {
            return prev;
          }
          return rescuesRes.rescues[0]?.id ?? null;
        });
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

    void loadNgoDispatchData();
    return () => {
      cancelled = true;
    };
  }, [ngoApi, page, reloadNonce, statusTab]);

  useEffect(() => {
    if (!selectedRescueId) {
      return;
    }

    let cancelled = false;
    async function loadSelectedDetails() {
      try {
        const detailRes = await ngoApi.getRescueDetails(selectedRescueId!);
        if (cancelled) return;
        setDetails(detailRes);
        setDetailsError(null);
        setReassignVolunteerId(detailRes.rescue.volunteerId);
        setDeliveryOtpInfo(null);
        setDeliveryOtpNotice(null);
        setOtpCodeInput("");
        setBrokenProofs({});

        if (
          detailRes.rescue.pickupProof ||
          detailRes.rescue.deliveryProof
        ) {
          try {
            const urlsRes = await ngoApi.getProofUrls(selectedRescueId!);
            if (!cancelled) {
              setProofUrls(urlsRes);
            }
          } catch {
            if (!cancelled) setProofUrls(null);
          }
        } else {
          setProofUrls(null);
        }
      } catch (error: unknown) {
        if (!cancelled) {
          setDetailsError(formatBackendApiError(error));
          setDetails(null);
        }
      } finally {
        if (!cancelled) {
          setDetailsLoading(false);
        }
      }
    }

    void loadSelectedDetails();
    return () => {
      cancelled = true;
    };
  }, [ngoApi, reloadNonce, selectedRescueId]);

  const unassignedAcceptedOffers = useMemo(() => {
    const activeRescueOfferIds = new Set(
      rescues
        .filter((r) => r.status !== "cancelled")
        .map((r) => r.offerId)
    );
    return acceptedOffers.filter((o) => !activeRescueOfferIds.has(o.id));
  }, [acceptedOffers, rescues]);

  const volunteerById = useMemo(
    () => new Map(volunteers.map((v) => [v.id, v])),
    [volunteers]
  );

  const handleRevealDeliveryOtp = async () => {
    if (!details || otpLoading) return;
    setOtpLoading(true);
    setDeliveryOtpNotice(null);
    try {
      const otpRes = await ngoApi.getDeliveryOtp(details.rescue.id);
      setDeliveryOtpInfo(otpRes);
    } catch (error: unknown) {
      if (
        error instanceof AuthApiError &&
        error.code === "OTP_DIRECT_RETRIEVAL_DISABLED_IN_PRODUCTION"
      ) {
        setDeliveryOtpInfo(null);
        setDeliveryOtpNotice(
          "Direct OTP display is disabled in production; share the verification code through your authorized notification channel or enter it below once presented by delivery staff."
        );
      } else {
        const msg = formatBackendApiError(error);
        setDeliveryOtpNotice(msg);
        toast.error(msg);
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const handleRegenerateDeliveryOtp = async () => {
    if (!details || otpLoading) return;
    setOtpLoading(true);
    setDeliveryOtpNotice(null);
    try {
      const regen = await ngoApi.regenerateDeliveryOtp(details.rescue.id);
      setDeliveryOtpInfo(null);
      setDeliveryOtpNotice(
        `New delivery OTP generated (expires ${new Date(regen.expiresAt).toLocaleTimeString()}).`
      );
      toast.success("Delivery OTP regenerated");
    } catch (error: unknown) {
      const msg = formatBackendApiError(error);
      setDeliveryOtpNotice(msg);
      toast.error(msg);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyDeliveryOtp = async () => {
    if (!details || verifyingOtp) return;
    const cleaned = otpCodeInput.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      toast.error("Enter a 6-digit numeric delivery OTP.");
      return;
    }

    setVerifyingOtp(true);
    try {
      const res = await ngoApi.verifyDeliveryOtp({
        rescueId: details.rescue.id,
        otp: cleaned,
      });
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              rescue: res.rescue,
              listing: prev.listing
                ? { ...prev.listing, status: res.listing.status }
                : prev.listing,
            }
          : prev
      );
      setOtpCodeInput("");
      setDeliveryOtpInfo(null);
      toast.success("Delivery verified — rescue marked delivered and listing collected.");
      setReloadNonce((n) => n + 1);
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleReassignVolunteer = async () => {
    if (!details || !reassignVolunteerId || reassigning) return;
    setReassigning(true);
    try {
      const res = await ngoApi.reassignVolunteer({
        rescueId: details.rescue.id,
        volunteerId: reassignVolunteerId,
      });
      setDetails((prev) => (prev ? { ...prev, rescue: res.rescue } : prev));
      toast.success("Volunteer reassigned");
      setReloadNonce((n) => n + 1);
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
    } finally {
      setReassigning(false);
    }
  };

  const handleProofFileSelected = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !details) return;

    setProofUploadError(null);
    setProofUploadStage("requesting_url");
    setProofUploadProgress(20);
    try {
      const res = await ngoApi.uploadAndAttachDeliveryProof({
        rescueId: details.rescue.id,
        file,
        onStageChange: (stage, progress) => {
          setProofUploadStage(stage);
          setProofUploadProgress(progress);
        },
      });
      setDetails((prev) => (prev ? { ...prev, rescue: res.rescue } : prev));
      const refreshedUrls = await ngoApi.getProofUrls(details.rescue.id);
      setProofUrls(refreshedUrls);
      toast.success("Delivery proof uploaded and attached");
    } catch (error: unknown) {
      const msg = formatBackendApiError(error);
      setProofUploadStage("error");
      setProofUploadError(msg);
      toast.error(msg);
    }
  };

  const handleRefreshProofUrls = async () => {
    if (!details) return;
    setBrokenProofs({});
    try {
      const urlsRes = await ngoApi.getProofUrls(details.rescue.id);
      setProofUrls(urlsRes);
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
    }
  };

  const handleCancelRescue = async () => {
    if (!details || cancelling) return;
    const reason = cancelReason.trim();
    if (reason.length < 5) {
      toast.error("Cancellation reason must be at least 5 characters.");
      return;
    }

    setCancelling(true);
    try {
      const res = await ngoApi.cancelRescue({
        rescueId: details.rescue.id,
        reason,
      });
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              rescue: res.rescue,
              listing: prev.listing
                ? { ...prev.listing, status: res.listing.status }
                : prev.listing,
            }
          : prev
      );
      setCancelReason("");
      toast.success("Rescue cancelled");
      setReloadNonce((n) => n + 1);
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <PageHeader
        title="NGO Rescue Dispatch & Delivery Verification"
        description="Assign verified volunteers to accepted offers, track pickups in transit, and complete deliveries with backend Delivery OTP verification."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={triggerReload}
            >
              <RefreshCw
                className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            <LinkButton to="/ngo" variant="outline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>NGO Marketplace</span>
            </LinkButton>
          </div>
        }
      />

      {loadError ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Unable to load NGO rescue dispatch</AlertTitle>
          <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerReload}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {!loading && unassignedAcceptedOffers.length > 0 ? (
        <section
          aria-label="Accepted offers awaiting volunteer assignment"
          className="space-y-3"
        >
          <h2 className="text-base font-semibold text-foreground">
            Accepted Offers Awaiting Volunteer Assignment (
            {unassignedAcceptedOffers.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {unassignedAcceptedOffers.map((offer) => (
              <Card key={offer.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge kind="offer" status={offer.status} />
                    {offer.listing ? (
                      <SafeWindowCountdown
                        expiresAt={offer.listing.safeUntil}
                        status={offer.listing.status}
                      />
                    ) : null}
                  </div>
                  <CardTitle className="text-base">
                    {offer.listing?.foodName ?? "Accepted food batch"}
                  </CardTitle>
                  <CardDescription>
                    {offer.listing
                      ? `${offer.listing.quantity} ${BACKEND_QUANTITY_UNIT_LABELS[offer.listing.quantityUnit]} · ${offer.listing.pickupAddress}`
                      : "Assign an active volunteer to start pickup."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <NgoVolunteerAssignCard
                    ngoApi={ngoApi}
                    offerId={offer.id}
                    preloadedVolunteers={volunteers}
                    onAssigned={(rescue) => {
                      setSelectedRescueId(rescue.id);
                      setReloadNonce((n) => n + 1);
                    }}
                  />
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-label="NGO rescues" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={statusTab}
            onValueChange={(v) => {
              setLoading(true);
              setStatusTab(v as RescueFilterTab);
              setPage(1);
            }}
            className="w-full overflow-x-auto md:w-auto"
          >
            <TabsList aria-label="Filter NGO rescues">
              <TabsTrigger value="all">All rescues</TabsTrigger>
              <TabsTrigger value="assigned">Assigned</TabsTrigger>
              <TabsTrigger value="in_transit">In transit</TabsTrigger>
              <TabsTrigger value="delivered">Delivered</TabsTrigger>
              <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
            </TabsList>
          </Tabs>
          <span className="text-xs text-muted-foreground">
            {pagination.total} total rescue{pagination.total === 1 ? "" : "s"}
          </span>
        </div>

        {loading ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <Skeleton className="h-64 lg:col-span-5" />
            <Skeleton className="h-64 lg:col-span-7" />
          </div>
        ) : rescues.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <p className="text-sm font-medium text-foreground">
                No rescues match this filter yet.
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                Accept a pending food offer from the NGO Marketplace and assign
                an eligible volunteer to create an active rescue.
              </p>
              <LinkButton to="/ngo" size="sm" variant="outline">
                Open NGO Marketplace
              </LinkButton>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              {rescues.map((rescue) => {
                const vol = volunteerById.get(rescue.volunteerId);
                const isSelected = selectedRescueId === rescue.id;
                return (
                  <Card
                    key={rescue.id}
                    className={
                      isSelected
                        ? "border-forest ring-1 ring-forest/30"
                        : "hover:border-foreground/30"
                    }
                  >
                    <CardHeader className="gap-2 pb-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge kind="pickup" status={rescue.status} />
                        <span className="text-xs text-muted-foreground">
                          {new Date(rescue.assignedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <CardTitle className="text-sm">
                        {vol ? `Volunteer: ${vol.fullName}` : "Assigned rescue"}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {BACKEND_RESCUE_STATUS_LABELS[rescue.status]}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between pt-0">
                      <span className="text-xs text-muted-foreground">
                        {rescue.deliveryOtpStatus.verifiedAt
                          ? "Delivery OTP verified"
                          : rescue.pickupOtpStatus.verifiedAt
                            ? "Pickup OTP verified"
                            : "Awaiting volunteer pickup"}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant={isSelected ? "default" : "outline"}
                        onClick={() => {
                          setDetailsLoading(true);
                          setDetailsError(null);
                          setSelectedRescueId(rescue.id);
                        }}
                      >
                        {isSelected ? "Inspecting" : "Inspect"}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}

              {pagination.totalPages > 1 ? (
                <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
                  <span>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => {
                        setLoading(true);
                        setPage((p) => Math.max(1, p - 1));
                      }}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Prev</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page >= pagination.totalPages}
                      onClick={() => {
                        setLoading(true);
                        setPage((p) =>
                          Math.min(pagination.totalPages, p + 1)
                        );
                      }}
                    >
                      <span>Next</span>
                      <ChevronRight
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="lg:col-span-7">
              {detailsLoading ? (
                <Card>
                  <CardHeader>
                    <Skeleton className="h-6 w-48" />
                    <Skeleton className="h-4 w-72" />
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-32 w-full" />
                  </CardContent>
                </Card>
              ) : detailsError || !details ? (
                <Alert variant="destructive">
                  <AlertTitle>Unable to load rescue details</AlertTitle>
                  <AlertDescription>
                    {detailsError ?? "Select a rescue from the list."}
                  </AlertDescription>
                </Alert>
              ) : (
                <Card>
                  <CardHeader className="gap-2 border-b border-border pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge
                        kind="pickup"
                        status={details.rescue.status}
                      />
                      {details.listing ? (
                        <SafeWindowCountdown
                          expiresAt={details.listing.safeUntil}
                          status={details.listing.status}
                        />
                      ) : null}
                    </div>
                    <CardTitle className="text-base">
                      {details.listing?.foodName ?? "Food Rescue Details"}
                    </CardTitle>
                    <CardDescription>
                      {details.listing
                        ? `${details.listing.quantity} ${BACKEND_QUANTITY_UNIT_LABELS[details.listing.quantityUnit]} · Pickup: ${details.listing.pickupAddress}`
                        : "Participant rescue details"}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-5 pt-5">
                    <div className="grid gap-3 rounded-lg bg-muted/40 p-4 text-xs sm:grid-cols-2">
                      <div className="flex items-center gap-2">
                        <UserCheck
                          className="h-4 w-4 text-forest"
                          aria-hidden="true"
                        />
                        <span>
                          Volunteer:{" "}
                          <strong className="text-foreground">
                            {volunteerById.get(details.rescue.volunteerId)
                              ?.fullName ?? "Assigned volunteer"}
                          </strong>
                        </span>
                      </div>
                      <div className="text-muted-foreground">
                        {volunteerById.get(details.rescue.volunteerId)
                          ?.phoneNumber
                          ? `Phone: ${volunteerById.get(details.rescue.volunteerId)!.phoneNumber}`
                          : "Contact via platform assignment"}
                      </div>
                      {details.ngo ? (
                        <div className="flex items-center gap-2 sm:col-span-2">
                          <MapPin
                            className="h-4 w-4 text-forest"
                            aria-hidden="true"
                          />
                          <span>
                            Destination: {details.ngo.organizationName},{" "}
                            {details.ngo.addressLine}, {details.ngo.city}
                          </span>
                        </div>
                      ) : null}
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <CalendarClock className="h-4 w-4" aria-hidden="true" />
                        <span>
                          Pickup OTP:{" "}
                          {details.rescue.pickupOtpStatus.verifiedAt
                            ? `Verified ${new Date(details.rescue.pickupOtpStatus.verifiedAt).toLocaleTimeString()}`
                            : "Pending volunteer pickup verification"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        <span>
                          Delivery OTP:{" "}
                          {details.rescue.deliveryOtpStatus.verifiedAt
                            ? `Verified ${new Date(details.rescue.deliveryOtpStatus.verifiedAt).toLocaleTimeString()}`
                            : `${details.rescue.deliveryOtpStatus.attempts}/${details.rescue.deliveryOtpStatus.maxAttempts} attempts used`}
                        </span>
                      </div>
                    </div>

                    {details.rescue.status === "assigned" ? (
                      <div className="space-y-3 rounded-lg border border-border p-4">
                        <div className="text-xs font-semibold text-foreground">
                          Reassign volunteer (only before pickup verification)
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="min-w-[200px] flex-1">
                            <Select
                              value={reassignVolunteerId}
                              onValueChange={(v) => {
                                if (v) setReassignVolunteerId(v);
                              }}
                            >
                              <SelectTrigger aria-label="Reassign volunteer">
                                <span>
                                  {volunteerById.get(reassignVolunteerId)
                                    ?.fullName ?? "Select active volunteer"}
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
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={
                              reassigning ||
                              !reassignVolunteerId ||
                              reassignVolunteerId ===
                                details.rescue.volunteerId
                            }
                            onClick={() => void handleReassignVolunteer()}
                          >
                            {reassigning ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Truck
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            )}
                            <span>Reassign</span>
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {details.rescue.status === "assigned" ||
                    details.rescue.status === "in_transit" ? (
                      <div className="space-y-4 rounded-lg border border-border p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                            <KeyRound
                              className="h-4 w-4 text-forest"
                              aria-hidden="true"
                            />
                            <span>NGO Delivery OTP Verification</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={otpLoading}
                              onClick={() => void handleRevealDeliveryOtp()}
                            >
                              Reveal Delivery OTP
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={otpLoading}
                              onClick={() =>
                                void handleRegenerateDeliveryOtp()
                              }
                            >
                              Regenerate
                            </Button>
                          </div>
                        </div>

                        {deliveryOtpInfo ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-sage-tint/45 p-3">
                            <div>
                              <div className="text-xs text-muted-foreground">
                                Active NGO delivery OTP
                              </div>
                              <div className="font-mono text-xl font-semibold tracking-widest text-forest tabular-nums">
                                {deliveryOtpInfo.otp}
                              </div>
                            </div>
                            <div className="text-right text-xs text-muted-foreground">
                              <div>
                                Expires:{" "}
                                {new Date(
                                  deliveryOtpInfo.expiresAt
                                ).toLocaleTimeString()}
                              </div>
                              <div>
                                {deliveryOtpInfo.attemptsRemaining} attempts
                                remaining
                              </div>
                            </div>
                          </div>
                        ) : null}

                        {deliveryOtpNotice ? (
                          <p className="text-xs text-muted-foreground">
                            {deliveryOtpNotice}
                          </p>
                        ) : null}

                        {details.rescue.status === "in_transit" ? (
                          <div className="space-y-3 border-t border-border pt-3">
                            <Label className="text-xs">
                              Confirm food arrival at NGO (enter 6-digit
                              delivery OTP)
                            </Label>
                            <div className="flex flex-wrap items-center gap-3">
                              <InputOTP
                                maxLength={6}
                                value={otpCodeInput}
                                onChange={setOtpCodeInput}
                                aria-label="Delivery OTP code"
                              >
                                <InputOTPGroup>
                                  <InputOTPSlot index={0} />
                                  <InputOTPSlot index={1} />
                                  <InputOTPSlot index={2} />
                                  <InputOTPSlot index={3} />
                                  <InputOTPSlot index={4} />
                                  <InputOTPSlot index={5} />
                                </InputOTPGroup>
                              </InputOTP>
                              <Button
                                type="button"
                                size="sm"
                                disabled={
                                  verifyingOtp || otpCodeInput.length !== 6
                                }
                                onClick={() => void handleVerifyDeliveryOtp()}
                              >
                                {verifyingOtp ? (
                                  <Loader2
                                    className="h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <CheckCircle2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>Verify Delivery</span>
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            Delivery verification enables once the assigned
                            volunteer verifies food pickup at the donor site.
                          </p>
                        )}
                      </div>
                    ) : null}

                    <div className="space-y-3 rounded-lg border border-border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          Rescue Proof Photographs
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {(details.rescue.pickupProof ||
                            details.rescue.deliveryProof) && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleRefreshProofUrls()}
                            >
                              <RefreshCw
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Refresh proof links</span>
                            </Button>
                          )}
                          {(details.rescue.status === "assigned" ||
                            details.rescue.status === "in_transit") && (
                            <>
                              <Input
                                ref={proofInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                aria-label="Upload delivery proof photograph"
                                onChange={(e) =>
                                  void handleProofFileSelected(e)
                                }
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={
                                  proofUploadStage === "requesting_url" ||
                                  proofUploadStage === "uploading"
                                }
                                onClick={() => proofInputRef.current?.click()}
                              >
                                <ImagePlus
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Upload delivery proof</span>
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {proofUploadStage === "requesting_url" ||
                      proofUploadStage === "uploading" ? (
                        <Progress
                          value={proofUploadProgress}
                          aria-label="Delivery proof upload progress"
                        />
                      ) : null}

                      {proofUploadError ? (
                        <p
                          className="text-xs font-medium text-destructive"
                          role="alert"
                        >
                          {proofUploadError}
                        </p>
                      ) : null}

                      <div className="grid gap-3 sm:grid-cols-2">
                        {(
                          [
                            ["Pickup Proof", proofUrls?.pickupProof ?? null],
                            ["Delivery Proof", proofUrls?.deliveryProof ?? null],
                          ] as const
                        ).map(([label, item]) => (
                          <div
                            key={label}
                            className="rounded-md border border-border bg-muted/20 p-2.5 text-xs"
                          >
                            <div className="mb-2 font-medium text-foreground">
                              {label}
                            </div>
                            {!item ? (
                              <span className="text-muted-foreground">
                                Not uploaded yet
                              </span>
                            ) : brokenProofs[label] ? (
                              <div className="flex flex-col items-center justify-center gap-1 py-4 text-center text-muted-foreground">
                                <ImageOff
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                                <span>Proof URL expired</span>
                              </div>
                            ) : (
                              <img
                                src={item.url}
                                alt={label}
                                className="aspect-[16/10] w-full rounded object-cover"
                                onError={() =>
                                  setBrokenProofs((prev) => ({
                                    ...prev,
                                    [label]: true,
                                  }))
                                }
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {details.rescue.status === "assigned" ||
                    details.rescue.status === "in_transit" ? (
                      <div className="flex justify-end">
                        <AlertDialog>
                          <AlertDialogTrigger
                            render={
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={cancelling}
                              >
                                <XCircle
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Cancel Rescue</span>
                              </Button>
                            }
                          />
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                Cancel active food rescue?
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                Cancelling stops pickup/delivery for this rescue
                                and marks the associated listing cancelled.
                                Provide a cancellation reason (at least 5
                                characters).
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <Textarea
                              rows={2}
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="Reason for cancellation (minimum 5 characters)"
                              aria-label="Cancellation reason"
                            />
                            <AlertDialogFooter>
                              <AlertDialogCancel>Keep rescue</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => void handleCancelRescue()}
                              >
                                Confirm cancellation
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    ) : null}

                    {details.rescue.auditTrail.length > 0 ? (
                      <div className="space-y-2 border-t border-border pt-3 text-xs">
                        <div className="font-semibold text-foreground">
                          Backend rescue audit timeline
                        </div>
                        <div className="space-y-1.5">
                          {details.rescue.auditTrail.map((ev, idx) => (
                            <div
                              key={`${ev.eventType}-${idx}`}
                              className="flex items-center justify-between text-muted-foreground"
                            >
                              <span className="capitalize">
                                {ev.eventType.replace(/_/g, " ")}
                              </span>
                              <span className="tabular-nums">
                                {new Date(ev.timestamp).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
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
