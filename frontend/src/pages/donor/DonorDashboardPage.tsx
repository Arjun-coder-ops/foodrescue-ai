import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  PackagePlus,
  Plus,
  Search,
  Sparkles,
  Truck,
  Utensils,
} from "lucide-react";
import {
  LinkButton,
  MetricTile,
  PageHeader,
  SafeWindowCountdown,
  StatusBadge,
} from "@/components/common";
import { DonorListingCard } from "@/components/donor";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import { formatMeals, formatWeightKg } from "@/lib/formatters";
import { getRemainingSafeMinutes } from "@/lib/matching-engine";

type DonorFilterTab =
  | "all"
  | "active"
  | "pending"
  | "accepted"
  | "pickup"
  | "completed"
  | "expired";

export function DonorDashboardPage() {
  const { listings, offers, pickups } = useFoodRescueStore();
  const [filterTab, setFilterTab] = useState<DonorFilterTab>("all");
  const [query, setQuery] = useState("");
  const [nowMs] = useState(() => Date.now());

  const stats = useMemo(() => {
    const active = listings.filter(
      (l) => l.status !== "rescued" && l.status !== "expired"
    );
    const accepted = offers.filter((o) => o.status === "accepted");
    const completedPickups = pickups.filter((p) => p.status === "delivered");
    const expiringSoon = active.filter(
      (l) => getRemainingSafeMinutes(l.expiresAt, nowMs) <= 90
    );
    const rescuedKg = listings
      .filter((l) => l.status === "rescued")
      .reduce((sum, l) => sum + l.quantityKg, 0);

    return {
      total: listings.length,
      activeCount: active.length,
      acceptedCount: accepted.length,
      completedPickups: completedPickups.length,
      expiringSoonCount: expiringSoon.length,
      rescuedKg,
    };
  }, [listings, offers, pickups, nowMs]);

  const filteredListings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((item) => {
      if (q) {
        const hay = `${item.title} ${item.donorName} ${item.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterTab === "all") return true;
      if (filterTab === "active")
        return item.status === "available" || item.status === "matched";
      if (filterTab === "pending")
        return offers.some(
          (o) => o.listingId === item.id && o.status === "pending"
        );
      if (filterTab === "accepted")
        return offers.some(
          (o) => o.listingId === item.id && o.status === "accepted"
        );
      if (filterTab === "pickup") return item.status === "pickup_scheduled";
      if (filterTab === "completed") return item.status === "rescued";
      if (filterTab === "expired") return item.status === "expired";
      return true;
    });
  }, [listings, offers, filterTab, query]);

  return (
    <>
      <PageHeader
        title="Donor Surplus Dashboard"
        description="Manage surplus batches, monitor NGO acceptance SLAs, and track verified pickups before expiry."
        action={
          <LinkButton to="/donor/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Start a Food Rescue</span>
          </LinkButton>
        }
      />

      <section
        aria-label="Donor overview metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        <MetricTile
          label="Total listings"
          value={String(stats.total)}
          context="Demo session batches"
          icon={PackagePlus}
        />
        <MetricTile
          label="Active rescues"
          value={String(stats.activeCount)}
          context="Open or matched"
          icon={Sparkles}
        />
        <MetricTile
          label="Accepted donations"
          value={String(stats.acceptedCount)}
          context="Confirmed by NGOs"
          icon={CheckCircle2}
        />
        <MetricTile
          label="Completed pickups"
          value={String(stats.completedPickups)}
          context="Dual-OTP verified"
          icon={Truck}
        />
        <MetricTile
          label="Expiring soon"
          value={String(stats.expiringSoonCount)}
          context="Under 90 min left"
          icon={Clock}
        />
        <MetricTile
          label="Rescued quantity"
          value={formatWeightKg(stats.rescuedKg)}
          context="Simulated verified kg"
          icon={Utensils}
        />
      </section>

      <section aria-label="Listing management" className="space-y-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <Tabs
            value={filterTab}
            onValueChange={(v) => setFilterTab(v as DonorFilterTab)}
            className="w-full overflow-x-auto md:w-auto"
          >
            <TabsList aria-label="Filter donor listings">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="pending">Pending NGO</TabsTrigger>
              <TabsTrigger value="accepted">Accepted</TabsTrigger>
              <TabsTrigger value="pickup">Pickup</TabsTrigger>
              <TabsTrigger value="completed">Completed</TabsTrigger>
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
              placeholder="Search food, caterer, district..."
              aria-label="Search donor listings"
              className="pl-9"
            />
          </div>
        </div>

        {filteredListings.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <p className="text-sm font-medium text-foreground">
                No listings match the current filter
              </p>
              <LinkButton to="/donor/new" size="sm">
                Post a new surplus batch
              </LinkButton>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredListings.map((listing) => (
              <DonorListingCard
                key={listing.id}
                listing={listing}
                action={
                  <div className="space-y-3 border-t border-border pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <SafeWindowCountdown
                        expiresAt={listing.expiresAt}
                        status={listing.status}
                      />
                      <span className="font-mono text-xs text-muted-foreground">
                        OTP {listing.donorOtp ?? "482916"}
                      </span>
                    </div>
                    <LinkButton
                      to={`/donor/listings/${listing.id}`}
                      variant="outline"
                      size="sm"
                      className="w-full justify-between"
                    >
                      <span>View matching &amp; escalation</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </LinkButton>
                  </div>
                }
              />
            ))}
          </div>
        )}
      </section>

      <section aria-label="Recent donor activity">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent rescue activity</CardTitle>
            <CardDescription>
              Live status updates across NGO offers and courier pickups (demo
              state).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {offers.slice(0, 4).map((offer) => (
              <div
                key={offer.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <Link
                    to={`/donor/listings/${offer.listingId}`}
                    className="font-semibold text-foreground hover:text-forest hover:underline"
                  >
                    {offer.listingTitle}
                  </Link>
                  <div className="text-muted-foreground">
                    Matched with {offer.ngoName} ({formatMeals(offer.requestedMeals)})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono tabular-nums">
                    {offer.aiMatchScore.toFixed(1)}%
                  </Badge>
                  <StatusBadge kind="offer" status={offer.status} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </>
  );
}
