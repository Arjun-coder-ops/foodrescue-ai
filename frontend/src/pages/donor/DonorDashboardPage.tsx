import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Truck,
} from "lucide-react";
import {
  LinkButton,
  MetricTile,
  PageHeader,
  SafeWindowCountdown,
} from "@/components/common";
import { DonorListingCard } from "@/components/donor";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDonorApi } from "@/hooks/useDonorApi";
import {
  formatDonorApiError,
  type DonorApiClient,
} from "@/services/donor-api";
import type {
  BackendFoodListing,
  BackendListingStatus,
  BackendPaginationMeta,
} from "@/types/donor";

type DonorFilterTab = "all" | BackendListingStatus;

const PAGE_LIMIT = 12;

export interface DonorDashboardPageProps {
  readonly donorApi?: DonorApiClient;
}

export function DonorDashboardPage(props: DonorDashboardPageProps = {}) {
  const defaultDonorApi = useDonorApi();
  const donorApi = props.donorApi ?? defaultDonorApi;

  const [filterTab, setFilterTab] = useState<DonorFilterTab>("all");
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [listings, setListings] = useState<BackendFoodListing[]>([]);
  const [pagination, setPagination] = useState<BackendPaginationMeta>({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const triggerReload = useCallback(() => {
    setLoading(true);
    setErrorMessage(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchListings() {
      try {
        const result = await donorApi.listMyListings({
          page,
          limit: PAGE_LIMIT,
          status: filterTab === "all" ? undefined : filterTab,
        });
        if (cancelled) return;
        setListings(result.listings);
        setPagination(result.pagination);
        setNowMs(Date.now());
        setErrorMessage(null);
      } catch (error: unknown) {
        if (cancelled) return;
        setErrorMessage(formatDonorApiError(error));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void fetchListings();
    return () => {
      cancelled = true;
    };
  }, [donorApi, filterTab, page, refreshNonce]);

  const stats = useMemo(() => {
    const availableCount = listings.filter((l) => l.status === "available").length;
    const reservedCount = listings.filter((l) => l.status === "reserved").length;
    const collectedCount = listings.filter((l) => l.status === "collected").length;
    const closedCount = listings.filter(
      (l) => l.status === "cancelled" || l.status === "expired"
    ).length;
    const expiringSoonCount = listings.filter((l) => {
      if (l.status !== "available" && l.status !== "reserved") return false;
      const diffMins = (new Date(l.safeUntil).getTime() - nowMs) / 60_000;
      return diffMins > 0 && diffMins <= 90;
    }).length;

    return {
      totalMatched: pagination.total,
      availableCount,
      reservedCount,
      collectedCount,
      closedCount,
      expiringSoonCount,
    };
  }, [listings, pagination.total, nowMs]);

  const visibleListings = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return listings;
    return listings.filter((item) => {
      const hay =
        `${item.foodName} ${item.description ?? ""} ${item.pickupAddress} ${item.category} ${item.foodType}`.toLowerCase();
      return hay.includes(q);
    });
  }, [listings, query]);

  const handleTabChange = (nextTab: string) => {
    setLoading(true);
    setErrorMessage(null);
    setFilterTab(nextTab as DonorFilterTab);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Donor Surplus Dashboard"
        description="Manage surplus food batches, update active details before pickup, and monitor safe-use deadlines."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={triggerReload}
              disabled={loading}
            >
              <RefreshCw
                className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            <LinkButton to="/donor/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Start a Food Rescue</span>
            </LinkButton>
          </div>
        }
      />

      <section
        aria-label="Donor overview metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        <MetricTile
          label={filterTab === "all" ? "All donor listings" : "Matching filter"}
          value={loading ? "—" : String(stats.totalMatched)}
          context="Total across all pages"
          icon={PackagePlus}
        />
        <MetricTile
          label="Available (this page)"
          value={loading ? "—" : String(stats.availableCount)}
          context={`Page ${pagination.page} open batches`}
          icon={Sparkles}
        />
        <MetricTile
          label="Reserved (this page)"
          value={loading ? "—" : String(stats.reservedCount)}
          context={`Page ${pagination.page} reserved`}
          icon={Truck}
        />
        <MetricTile
          label="Collected (this page)"
          value={loading ? "—" : String(stats.collectedCount)}
          context={`Page ${pagination.page} delivered`}
          icon={CheckCircle2}
        />
        <MetricTile
          label="Expiring soon (this page)"
          value={loading ? "—" : String(stats.expiringSoonCount)}
          context={`Page ${pagination.page} under 90m`}
          icon={Clock}
        />
        <MetricTile
          label="Closed (this page)"
          value={loading ? "—" : String(stats.closedCount)}
          context={`Page ${pagination.page} closed`}
          icon={Archive}
        />
      </section>

      <section aria-label="Listing management" className="space-y-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <Tabs
            value={filterTab}
            onValueChange={handleTabChange}
            className="w-full overflow-x-auto md:w-auto"
          >
            <TabsList aria-label="Filter donor listings">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="available">Available</TabsTrigger>
              <TabsTrigger value="reserved">Reserved</TabsTrigger>
              <TabsTrigger value="collected">Collected</TabsTrigger>
              <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
              <TabsTrigger value="expired">Expired</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search food name or address..."
              aria-label="Search donor listings"
              className="pl-9"
            />
          </div>
        </div>

        {errorMessage ? (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Unable to load your food listings</AlertTitle>
            <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-3">
              <span>{errorMessage}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={triggerReload}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {loading ? (
          <div
            aria-label="Loading donor listings"
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {[0, 1, 2].map((idx) => (
              <Card key={idx}>
                <CardHeader className="gap-3">
                  <div className="flex justify-between">
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-5 w-20" />
                  </div>
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                </CardHeader>
                <CardContent className="space-y-3">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-8 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : visibleListings.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <p className="text-sm font-medium text-foreground">
                {pagination.total === 0 && filterTab === "all"
                  ? "You have not created any surplus food listings yet."
                  : "No donor listings match the selected filter or search."}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {filterTab !== "all" || query ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLoading(true);
                      setErrorMessage(null);
                      setFilterTab("all");
                      setQuery("");
                      setPage(1);
                    }}
                  >
                    Reset filters
                  </Button>
                ) : null}
                <LinkButton to="/donor/new" size="sm">
                  Post a surplus food batch
                </LinkButton>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleListings.map((listing) => (
                <DonorListingCard
                  key={listing.id}
                  listing={listing}
                  action={
                    <div className="space-y-3 border-t border-border pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <SafeWindowCountdown
                          expiresAt={listing.safeUntil}
                          status={listing.status}
                        />
                        <span className="text-xs text-muted-foreground">
                          Posted{" "}
                          {new Date(listing.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <LinkButton
                        to={`/donor/listings/${listing.id}`}
                        variant="outline"
                        size="sm"
                        className="w-full justify-between"
                      >
                        <span>View details &amp; manage</span>
                        <ArrowRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </LinkButton>
                    </div>
                  }
                />
              ))}
            </div>

            {pagination.totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
                <span>
                  Page {pagination.page} of {pagination.totalPages} (
                  {pagination.total} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || loading}
                    onClick={() => {
                      setLoading(true);
                      setPage((p) => Math.max(1, p - 1));
                    }}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Previous</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= pagination.totalPages || loading}
                    onClick={() => {
                      setLoading(true);
                      setPage((p) => Math.min(pagination.totalPages, p + 1));
                    }}
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}
