import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Truck,
  Utensils,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  LinkButton,
  MetricTile,
  PageHeader,
  SafeWindowCountdown,
  StatusBadge,
} from "@/components/common";
import { NgoOrganizationCard, NgoProfilePanel } from "@/components/ngo";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AuthContext } from "@/context/AuthContext";
import { useNgoApi } from "@/hooks/useNgoApi";
import { formatTimeWindow } from "@/lib/formatters";
import { AuthApiError } from "@/services/auth-api";
import { formatBackendApiError, type NgoApiClient } from "@/services/ngo-api";
import type { BackendPaginationMeta } from "@/types/donor";
import {
  BACKEND_FOOD_CATEGORY_LABELS,
  BACKEND_FOOD_TYPE_LABELS,
  BACKEND_QUANTITY_UNIT_LABELS,
} from "@/types/donor";
import {
  BACKEND_OFFER_STATUS_LABELS,
  type BackendNgoOfferView,
  type BackendPublicFoodRescue,
  type BackendPublicNgoProfile,
  type NgoVisibleOfferStatus,
} from "@/types/ngo-api";

const OFFERS_PAGE_LIMIT = 10;

export interface NgoMarketplacePageProps {
  readonly ngoApi?: NgoApiClient;
}

export function NgoMarketplacePage(props: NgoMarketplacePageProps = {}) {
  const auth = useContext(AuthContext);
  const defaultNgoApi = useNgoApi();
  const ngoApi = props.ngoApi ?? defaultNgoApi;

  const [profile, setProfile] = useState<BackendPublicNgoProfile | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [offerStatusTab, setOfferStatusTab] =
    useState<NgoVisibleOfferStatus>("pending");
  const [offerPage, setOfferPage] = useState(1);
  const [offers, setOffers] = useState<BackendNgoOfferView[]>([]);
  const [offersPagination, setOffersPagination] =
    useState<BackendPaginationMeta>({
      page: 1,
      limit: OFFERS_PAGE_LIMIT,
      total: 0,
      totalPages: 0,
    });
  const [offersLoading, setOffersLoading] = useState(false);
  const [offersError, setOffersError] = useState<string | null>(null);

  const [rescues, setRescues] = useState<BackendPublicFoodRescue[]>([]);
  const [directoryNgos, setDirectoryNgos] = useState<BackendPublicNgoProfile[]>(
    []
  );
  const [respondingOfferId, setRespondingOfferId] = useState<string | null>(
    null
  );
  const [reloadNonce, setReloadNonce] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const triggerFullReload = useCallback(() => {
    setProfileLoading(true);
    setProfileError(null);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      try {
        const myProfile = await ngoApi.getMyProfile();
        if (cancelled) return;
        setProfile(myProfile);
        setProfileMissing(false);
        setProfileError(null);
        if (myProfile.verificationStatus === "verified") {
          setOffersLoading(true);
        }
      } catch (error: unknown) {
        if (cancelled) return;
        if (
          error instanceof AuthApiError &&
          error.status === 404 &&
          error.code === "NGO_PROFILE_NOT_FOUND"
        ) {
          setProfile(null);
          setProfileMissing(true);
          setProfileError(null);
        } else {
          setProfileError(formatBackendApiError(error));
        }
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    }
    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [ngoApi, reloadNonce]);

  const isVerifiedNgo = profile?.verificationStatus === "verified";

  useEffect(() => {
    if (!isVerifiedNgo) {
      return;
    }

    let cancelled = false;
    async function loadVerifiedMarketplaceData() {
      try {
        const [offersRes, rescuesRes, directoryRes] = await Promise.all([
          ngoApi.listOffers({
            status: offerStatusTab,
            page: offerPage,
            limit: OFFERS_PAGE_LIMIT,
          }),
          ngoApi.listNgoRescues({ page: 1, limit: 50 }),
          ngoApi.listVerifiedNgos({ page: 1, limit: 6 }),
        ]);
        if (cancelled) return;
        setOffers(offersRes.offers);
        setOffersPagination(offersRes.pagination);
        setRescues(rescuesRes.rescues);
        setDirectoryNgos(directoryRes.ngos);
        setOffersError(null);
        setNowMs(Date.now());
      } catch (error: unknown) {
        if (!cancelled) {
          setOffersError(formatBackendApiError(error));
        }
      } finally {
        if (!cancelled) {
          setOffersLoading(false);
        }
      }
    }

    void loadVerifiedMarketplaceData();
    return () => {
      cancelled = true;
    };
  }, [isVerifiedNgo, ngoApi, offerPage, offerStatusTab, reloadNonce]);

  const stats = useMemo(() => {
    const activeRescues = rescues.filter(
      (r) => r.status === "assigned" || r.status === "in_transit"
    ).length;
    const deliveredRescues = rescues.filter(
      (r) => r.status === "delivered"
    ).length;

    return {
      matchingTabTotal: offersPagination.total,
      offersOnPage: offers.length,
      activeRescues,
      deliveredRescues,
      maxMealCapacity: profile?.maxMealCapacity ?? 0,
    };
  }, [offers.length, offersPagination.total, profile?.maxMealCapacity, rescues]);

  const handleOfferTabChange = (nextStatus: string) => {
    setOffersLoading(true);
    setOffersError(null);
    setOfferStatusTab(nextStatus as NgoVisibleOfferStatus);
    setOfferPage(1);
  };

  const handleAccept = async (offerId: string) => {
    if (!isVerifiedNgo || respondingOfferId) return;
    setRespondingOfferId(offerId);
    try {
      const res = await ngoApi.acceptOffer(offerId);
      toast.success(
        `Offer accepted for ${res.listing.foodName}. Assign a volunteer in Rescue Dispatch.`
      );
      setOffersLoading(true);
      setReloadNonce((n) => n + 1);
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
      setOffersLoading(true);
      setReloadNonce((n) => n + 1);
    } finally {
      setRespondingOfferId(null);
    }
  };

  const handleReject = async (offerId: string) => {
    if (!isVerifiedNgo || respondingOfferId) return;
    setRespondingOfferId(offerId);
    try {
      await ngoApi.rejectOffer(offerId);
      toast.info(
        "Offer rejected. Backend escalation handles sequential handoff."
      );
      setOffersLoading(true);
      setReloadNonce((n) => n + 1);
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
      setOffersLoading(true);
      setReloadNonce((n) => n + 1);
    } finally {
      setRespondingOfferId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="NGO Marketplace & Verification"
        description="Manage your NGO verification profile, review prioritized rescue offers sequentially dispatched to your kitchen, and assign volunteers."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerFullReload}
              disabled={profileLoading || offersLoading}
            >
              <RefreshCw
                className={
                  profileLoading || offersLoading
                    ? "h-4 w-4 animate-spin"
                    : "h-4 w-4"
                }
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            {isVerifiedNgo ? (
              <LinkButton to="/pickups" variant="outline">
                <Truck className="h-4 w-4" aria-hidden="true" />
                <span>Rescue Dispatch ({stats.activeRescues})</span>
              </LinkButton>
            ) : null}
          </div>
        }
      />

      {auth?.user?.role === "ngo" &&
      auth.user.ngoVerificationStatus !== "verified" ? (
        <Alert
          variant={
            auth.user.ngoVerificationStatus === "rejected"
              ? "destructive"
              : "default"
          }
        >
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>
            Verification required ({auth.user.ngoVerificationStatus})
          </AlertTitle>
          <AlertDescription>
            Accepting food rescue offers and volunteer dispatch remain locked
            until an administrator verifies your NGO profile.
          </AlertDescription>
        </Alert>
      ) : null}

      {profileLoading ? (
        <Card aria-label="Loading NGO profile">
          <CardHeader className="space-y-2">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-4 w-80" />
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </CardContent>
        </Card>
      ) : profileError ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Unable to load NGO profile</AlertTitle>
          <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <span>{profileError}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerFullReload}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <NgoProfilePanel
          ngoApi={ngoApi}
          profile={profileMissing ? null : profile}
          onProfileUpdated={(updated) => {
            setProfile(updated);
            setProfileMissing(false);
          }}
          onVerificationStateChanged={async () => {
            if (auth?.refreshSession) {
              await auth.refreshSession();
            }
            setReloadNonce((n) => n + 1);
          }}
        />
      )}

      {!profileLoading && !profileError && !isVerifiedNgo ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert
                className="h-4 w-4 text-warning"
                aria-hidden="true"
              />
              <span>Verified NGO Status Required for Offers</span>
            </CardTitle>
            <CardDescription>
              {profileMissing
                ? "Complete NGO profile registration above to enter administrator review. Only verified NGOs can view or accept food rescue offers."
                : `Your NGO profile is currently "${profile?.verificationStatus ?? "pending"}". Food rescue offers and volunteer dispatch are locked by the backend until an admin verifies your organization.`}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      {isVerifiedNgo ? (
        <>
          <section
            aria-label="NGO dashboard metrics"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <MetricTile
              label={`${BACKEND_OFFER_STATUS_LABELS[offerStatusTab]} offers`}
              value={offersLoading ? "—" : String(stats.matchingTabTotal)}
              context="Total across all pages"
              icon={Sparkles}
            />
            <MetricTile
              label="Offers (this page)"
              value={offersLoading ? "—" : String(stats.offersOnPage)}
              context={`Page ${offersPagination.page} shown`}
              icon={Clock}
            />
            <MetricTile
              label="Active rescues"
              value={offersLoading ? "—" : String(stats.activeRescues)}
              context="Assigned or in transit"
              icon={Truck}
            />
            <MetricTile
              label="Completed deliveries"
              value={offersLoading ? "—" : String(stats.deliveredRescues)}
              context="Loaded NGO rescues"
              icon={Utensils}
            />
            <MetricTile
              label="Meal capacity"
              value={stats.maxMealCapacity.toLocaleString()}
              context={
                profile?.isCurrentlyAccepting
                  ? "Currently accepting"
                  : "Intake paused"
              }
              icon={Building2}
            />
          </section>

          <section aria-label="Marketplace offers" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs
                value={offerStatusTab}
                onValueChange={handleOfferTabChange}
                className="w-full overflow-x-auto md:w-auto"
              >
                <TabsList aria-label="Filter NGO offers by status">
                  <TabsTrigger value="pending">Pending</TabsTrigger>
                  <TabsTrigger value="accepted">Accepted</TabsTrigger>
                  <TabsTrigger value="rejected">Rejected</TabsTrigger>
                  <TabsTrigger value="expired">Expired</TabsTrigger>
                  <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
                </TabsList>
              </Tabs>
              <span className="text-xs text-muted-foreground">
                Sequential dispatch: queued offers remain hidden until
                activated for your NGO.
              </span>
            </div>

            {offersError ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>Unable to load NGO offers</AlertTitle>
                <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span>{offersError}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={triggerFullReload}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </Button>
                </AlertDescription>
              </Alert>
            ) : null}

            {offersLoading ? (
              <div
                aria-label="Loading NGO offers"
                className="grid gap-5 md:grid-cols-2"
              >
                {[0, 1].map((idx) => (
                  <Card key={idx}>
                    <CardHeader className="gap-2">
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-6 w-3/4" />
                      <Skeleton className="h-4 w-full" />
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Skeleton className="h-20 w-full" />
                      <Skeleton className="h-9 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : offers.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No {BACKEND_OFFER_STATUS_LABELS[offerStatusTab].toLowerCase()}{" "}
                    offers found for your NGO.
                  </p>
                  <p className="max-w-md text-xs text-muted-foreground">
                    When the backend matching and escalation engine activates an
                    offer for your kitchen, it appears under Pending.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid gap-5 md:grid-cols-2">
                  {offers.map((offer) => {
                    const listing = offer.listing;
                    const expiresAtMs = offer.expiresAt
                      ? new Date(offer.expiresAt).getTime()
                      : 0;
                    const responseWindowExpired =
                      offer.status === "pending" &&
                      expiresAtMs > 0 &&
                      expiresAtMs <= nowMs;
                    const canRespond =
                      offer.status === "pending" &&
                      !responseWindowExpired &&
                      isVerifiedNgo;
                    const isBusy = respondingOfferId === offer.id;

                    return (
                      <Card
                        key={offer.id}
                        className="flex flex-col justify-between"
                      >
                        <div>
                          <CardHeader className="gap-2 pb-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <StatusBadge kind="offer" status={offer.status} />
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge
                                  variant="primary"
                                  className="font-mono tabular-nums"
                                >
                                  Score {offer.matchScore.toFixed(1)}/100 · Rank #
                                  {offer.rank}
                                </Badge>
                                {listing ? (
                                  <SafeWindowCountdown
                                    expiresAt={listing.safeUntil}
                                    status={listing.status}
                                  />
                                ) : null}
                              </div>
                            </div>
                            <CardTitle className="leading-snug">
                              {listing?.foodName ?? "Matched surplus listing"}
                            </CardTitle>
                            <CardDescription>
                              {listing
                                ? listing.pickupAddress
                                : "Pickup location details"}
                            </CardDescription>
                          </CardHeader>

                          <CardContent className="space-y-3">
                            {listing ? (
                              <div className="grid grid-cols-2 gap-2.5 rounded-lg bg-muted/45 p-3 text-xs">
                                <div>
                                  <span className="text-muted-foreground">
                                    Quantity:{" "}
                                  </span>
                                  <span className="font-semibold text-foreground tabular-nums">
                                    {listing.quantity}{" "}
                                    {
                                      BACKEND_QUANTITY_UNIT_LABELS[
                                        listing.quantityUnit
                                      ]
                                    }
                                  </span>
                                </div>
                                <div className="text-right">
                                  <span className="font-medium text-foreground">
                                    {BACKEND_FOOD_TYPE_LABELS[listing.foodType]}
                                  </span>{" "}
                                  ·{" "}
                                  {
                                    BACKEND_FOOD_CATEGORY_LABELS[
                                      listing.category
                                    ]
                                  }
                                </div>
                                <div className="flex items-center gap-1 text-muted-foreground">
                                  <Navigation
                                    className="h-3.5 w-3.5 text-forest"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {offer.distanceKm.toFixed(1)} km straight-line
                                  </span>
                                </div>
                                <div className="text-right text-muted-foreground tabular-nums">
                                  {formatTimeWindow(
                                    listing.preparedAt,
                                    listing.safeUntil
                                  )}
                                </div>
                              </div>
                            ) : null}

                            <div className="space-y-1 text-xs text-muted-foreground">
                              <div className="flex items-center gap-1.5">
                                <MapPin
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  {offer.matchReasons.foodCompatibility} ·{" "}
                                  {offer.matchReasons.capacityFit}
                                </span>
                              </div>
                              {offer.expiresAt ? (
                                <div>
                                  Response deadline:{" "}
                                  <span className="font-medium text-foreground">
                                    {new Date(offer.expiresAt).toLocaleString()}
                                  </span>
                                </div>
                              ) : null}
                            </div>
                          </CardContent>
                        </div>

                        <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {canRespond ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isBusy || respondingOfferId !== null}
                                  onClick={() => void handleAccept(offer.id)}
                                >
                                  {isBusy ? (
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
                                  <span>Accept offer</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isBusy || respondingOfferId !== null}
                                  onClick={() => void handleReject(offer.id)}
                                >
                                  <XCircle
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Reject</span>
                                </Button>
                              </>
                            ) : responseWindowExpired ? (
                              <Badge variant="destructive">
                                Offer deadline passed — refresh
                              </Badge>
                            ) : null}
                          </div>

                          <LinkButton
                            to={`/ngo/offers/${offer.id}`}
                            variant="ghost"
                            size="sm"
                          >
                            <span>Offer details</span>
                            <ArrowRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </LinkButton>
                        </CardFooter>
                      </Card>
                    );
                  })}
                </div>

                {offersPagination.totalPages > 1 ? (
                  <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
                    <span>
                      Page {offersPagination.page} of{" "}
                      {offersPagination.totalPages} ({offersPagination.total}{" "}
                      total)
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={offerPage <= 1 || offersLoading}
                        onClick={() => {
                          setOffersLoading(true);
                          setOfferPage((p) => Math.max(1, p - 1));
                        }}
                      >
                        <ChevronLeft
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>Previous</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={
                          offerPage >= offersPagination.totalPages ||
                          offersLoading
                        }
                        onClick={() => {
                          setOffersLoading(true);
                          setOfferPage((p) =>
                            Math.min(offersPagination.totalPages, p + 1)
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
              </>
            )}
          </section>

          {directoryNgos.length > 0 ? (
            <section
              aria-label="Verified NGO partners"
              className="space-y-4"
            >
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Verified NGO Directory
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {directoryNgos.map((ngo) => (
                  <NgoOrganizationCard key={ngo.id} ngo={ngo} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </>
  );
}
