import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Truck,
  Utensils,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  LinkButton,
  PageHeader,
  SafeWindowCountdown,
  StatusBadge,
} from "@/components/common";
import { NgoVolunteerAssignCard } from "@/components/ngo";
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
import { useNgoApi } from "@/hooks/useNgoApi";
import {
  formatBackendApiError,
  type NgoApiClient,
} from "@/services/ngo-api";
import {
  BACKEND_FOOD_CATEGORY_LABELS,
  BACKEND_FOOD_TYPE_LABELS,
  BACKEND_LISTING_STATUS_LABELS,
  BACKEND_QUANTITY_UNIT_LABELS,
} from "@/types/donor";
import {
  BACKEND_OFFER_STATUS_LABELS,
  BACKEND_RESCUE_STATUS_LABELS,
  type BackendNgoOfferView,
  type BackendPublicFoodRescue,
} from "@/types/ngo-api";

export interface OfferDetailPageProps {
  readonly ngoApi?: NgoApiClient;
}

export function OfferDetailPage(props: OfferDetailPageProps = {}) {
  const { id } = useParams();
  const defaultNgoApi = useNgoApi();
  const ngoApi = props.ngoApi ?? defaultNgoApi;

  const [offer, setOffer] = useState<BackendNgoOfferView | null>(null);
  const [linkedRescue, setLinkedRescue] =
    useState<BackendPublicFoodRescue | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState<
    "accept" | "reject" | null
  >(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const triggerReload = useCallback(() => {
    setLoading(true);
    setErrorMessage(null);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadOfferDetail() {
      if (!id) {
        setErrorMessage("Missing offer ID.");
        setLoading(false);
        return;
      }

      try {
        const foundOffer = await ngoApi.getOfferById(id);
        if (cancelled) return;

        setOffer(foundOffer);
        setErrorMessage(null);
        setNowMs(Date.now());

        if (foundOffer.status === "accepted") {
          try {
            const rescuesRes = await ngoApi.listNgoRescues({
              page: 1,
              limit: 50,
            });
            if (!cancelled) {
              const matchingRescue =
                rescuesRes.rescues.find(
                  (r) =>
                    r.offerId === foundOffer.id && r.status !== "cancelled"
                ) ?? null;
              setLinkedRescue(matchingRescue);
            }
          } catch {
            if (!cancelled) {
              setLinkedRescue(null);
            }
          }
        } else {
          setLinkedRescue(null);
        }
      } catch (error: unknown) {
        if (!cancelled) {
          setErrorMessage(formatBackendApiError(error));
          setOffer(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadOfferDetail();
    return () => {
      cancelled = true;
    };
  }, [id, ngoApi, reloadNonce]);

  const handleAccept = async () => {
    if (!offer || submittingAction) return;
    setSubmittingAction("accept");
    try {
      const res = await ngoApi.acceptOffer(offer.id);
      setOffer((prev) =>
        prev
          ? {
              ...prev,
              ...res.offer,
              listing: prev.listing
                ? { ...prev.listing, status: res.listing.status }
                : prev.listing,
            }
          : prev
      );
      toast.success(
        "Offer accepted and food listing reserved. Assign a volunteer below."
      );
      setReloadNonce((n) => n + 1);
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
      setReloadNonce((n) => n + 1);
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleReject = async () => {
    if (!offer || submittingAction) return;
    setSubmittingAction("reject");
    try {
      const res = await ngoApi.rejectOffer(offer.id);
      setOffer((prev) => (prev ? { ...prev, ...res.offer } : prev));
      toast.info(
        "Offer rejected. The backend escalation engine will notify the next queued NGO if eligible."
      );
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
      setReloadNonce((n) => n + 1);
    } finally {
      setSubmittingAction(null);
    }
  };

  if (loading) {
    return (
      <div aria-label="Loading offer details" className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-72 lg:col-span-7" />
          <Skeleton className="h-72 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (errorMessage || !offer) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle
              className="h-4 w-4 text-destructive"
              aria-hidden="true"
            />
            <span>Rescue offer unavailable</span>
          </CardTitle>
          <CardDescription>
            {errorMessage ??
              "Return to the NGO Marketplace to view active offers."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={triggerReload}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
          <LinkButton to="/ngo" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to NGO Marketplace</span>
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  const listing = offer.listing;
  const expiresAtMs = offer.expiresAt
    ? new Date(offer.expiresAt).getTime()
    : 0;
  const isResponseExpired =
    offer.status === "pending" && expiresAtMs > 0 && expiresAtMs <= nowMs;
  const canAct = offer.status === "pending" && !isResponseExpired;

  return (
    <>
      <PageHeader
        title={listing?.foodName ?? `Offer #${offer.rank}`}
        description={
          listing?.pickupAddress ??
          `Sequential offer rank #${offer.rank} · Match score ${offer.matchScore.toFixed(1)}/100`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="offer" status={offer.status} />
            {listing ? (
              <SafeWindowCountdown
                expiresAt={listing.safeUntil}
                status={listing.status}
              />
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerReload}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
            <LinkButton to="/ngo" variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Marketplace</span>
            </LinkButton>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Surplus food batch details
            </CardTitle>
            <CardDescription>
              {listing?.description ?? "No extra preparation notes provided."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {listing ? (
              <div className="grid gap-3 rounded-lg bg-muted/40 p-4 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <Utensils
                    className="h-4 w-4 text-forest"
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-foreground">
                    {listing.quantity}{" "}
                    {BACKEND_QUANTITY_UNIT_LABELS[listing.quantityUnit]}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary">
                    {BACKEND_FOOD_CATEGORY_LABELS[listing.category]}
                  </Badge>
                  <Badge variant="outline">
                    {BACKEND_FOOD_TYPE_LABELS[listing.foodType]}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Prepared: {new Date(listing.preparedAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Safe until: {new Date(listing.safeUntil).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2 sm:col-span-2">
                  <MapPin
                    className="h-4 w-4 text-forest"
                    aria-hidden="true"
                  />
                  <span>
                    {listing.pickupAddress} (
                    {listing.location.coordinates[1].toFixed(4)},{" "}
                    {listing.location.coordinates[0].toFixed(4)})
                  </span>
                </div>
                <div className="text-muted-foreground sm:col-span-2">
                  Listing status:{" "}
                  <span className="font-medium text-foreground">
                    {BACKEND_LISTING_STATUS_LABELS[listing.status]}
                  </span>
                </div>
              </div>
            ) : (
              <Alert>
                <AlertTitle>Listing summary unavailable</AlertTitle>
                <AlertDescription>
                  The associated listing record could not be loaded for this
                  offer.
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-4 text-xs">
              <div className="font-semibold text-foreground">
                Backend matching breakdown (Score {offer.matchScore.toFixed(1)}
                /100)
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Navigation
                    className="h-3.5 w-3.5 text-forest"
                    aria-hidden="true"
                  />
                  <span>Distance: {offer.distanceKm.toFixed(2)} km</span>
                </div>
                <div className="text-muted-foreground">
                  Compatibility: {offer.matchReasons.foodCompatibility}
                </div>
                <div className="text-muted-foreground">
                  Capacity fit: {offer.matchReasons.capacityFit}
                </div>
                <div className="text-muted-foreground">
                  Remaining safe time: {offer.matchReasons.remainingSafeMinutes}{" "}
                  min
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-border pt-2 sm:grid-cols-4">
                <span>
                  Proximity: {offer.matchReasons.breakdown.proximityScore}/40
                </span>
                <span>
                  Capacity: {offer.matchReasons.breakdown.capacityScore}/30
                </span>
                <span>
                  Safe window: {offer.matchReasons.breakdown.safeWindowScore}/20
                </span>
                <span>
                  Availability:{" "}
                  {offer.matchReasons.breakdown.availabilityScore}/10
                </span>
              </div>
              <p className="text-muted-foreground">
                {offer.matchReasons.heuristicNote}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Offer decision &amp; volunteer dispatch
            </CardTitle>
            <CardDescription>
              Sequential offer rank #{offer.rank}. Accepting reserves this batch
              on the backend and enables volunteer assignment.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5 rounded-lg border border-border bg-muted/35 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">
                  Status: {BACKEND_OFFER_STATUS_LABELS[offer.status]}
                </span>
                <Badge variant="outline" className="font-mono tabular-nums">
                  Rank #{offer.rank}
                </Badge>
              </div>
              {offer.expiresAt ? (
                <div className="text-muted-foreground">
                  Offer deadline: {new Date(offer.expiresAt).toLocaleString()}
                </div>
              ) : null}
              {offer.respondedAt ? (
                <div className="text-muted-foreground">
                  Responded at: {new Date(offer.respondedAt).toLocaleString()}
                </div>
              ) : null}
            </div>

            {canAct ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => void handleAccept()}
                >
                  {submittingAction === "accept" ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Accept Offer</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={submittingAction !== null}
                  onClick={() => void handleReject()}
                >
                  {submittingAction === "reject" ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Reject Offer</span>
                </Button>
              </div>
            ) : isResponseExpired ? (
              <Alert variant="destructive">
                <AlertTitle>Offer response deadline elapsed</AlertTitle>
                <AlertDescription>
                  This offer can no longer be accepted. Refresh to check updated
                  status.
                </AlertDescription>
              </Alert>
            ) : offer.status !== "accepted" ? (
              <Alert>
                <AlertTitle>
                  Offer {BACKEND_OFFER_STATUS_LABELS[offer.status].toLowerCase()}
                </AlertTitle>
                <AlertDescription>
                  Only pending offers can be accepted or rejected.
                </AlertDescription>
              </Alert>
            ) : null}

            {offer.status === "accepted" ? (
              linkedRescue ? (
                <div className="space-y-3 rounded-lg border border-border bg-sage-tint/35 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Truck
                        className="h-4 w-4 text-forest"
                        aria-hidden="true"
                      />
                      <span>
                        {BACKEND_RESCUE_STATUS_LABELS[linkedRescue.status]}
                      </span>
                    </span>
                    <StatusBadge kind="pickup" status={linkedRescue.status} />
                  </div>
                  <div className="text-muted-foreground">
                    Assigned on{" "}
                    {new Date(linkedRescue.assignedAt).toLocaleString()}
                  </div>
                  <LinkButton
                    to="/pickups"
                    size="sm"
                    variant="outline"
                    className="w-full"
                  >
                    Manage Rescue, Reassign &amp; Delivery OTP
                  </LinkButton>
                </div>
              ) : (
                <NgoVolunteerAssignCard
                  ngoApi={ngoApi}
                  offerId={offer.id}
                  onAssigned={(rescue) => {
                    setLinkedRescue(rescue);
                  }}
                />
              )
            ) : null}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
