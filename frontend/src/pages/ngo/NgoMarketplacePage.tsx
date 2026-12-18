import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Navigation,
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
import { NgoOrganizationCard } from "@/components/ngo";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import {
  FOOD_CATEGORY_LABELS,
  formatMeals,
  formatWeightKg,
} from "@/lib/formatters";
import { getRemainingSafeMinutes } from "@/lib/matching-engine";
import type { FoodCategory } from "@/types";

type SortMode = "compatibility" | "nearest" | "urgent";
type SafeWindowFilter = "all" | "under_2h" | "over_2h";

export function NgoMarketplacePage() {
  const { offers, listings, ngos, pickups, acceptOffer, declineOffer } =
    useFoodRescueStore();

  const [sortBy, setSortBy] = useState<SortMode>("compatibility");
  const [categoryFilter, setCategoryFilter] = useState<FoodCategory | "all">(
    "all"
  );
  const [safeWindowFilter, setSafeWindowFilter] =
    useState<SafeWindowFilter>("all");
  const [minPortions, setMinPortions] = useState<string>("0");
  const [nowMs] = useState(() => Date.now());

  const stats = useMemo(() => {
    const available = offers.filter(
      (o) => o.status === "pending" || o.status === "recommended"
    );
    const accepted = offers.filter((o) => o.status === "accepted");
    const pending = offers.filter((o) => o.status === "pending");
    const activePickups = pickups.filter((p) => p.status !== "delivered");
    const mealsReceived = pickups
      .filter((p) => p.status === "delivered")
      .reduce((sum, p) => sum + p.estimatedMeals, 0);
    const openCapacity = ngos
      .filter((n) => n.verificationStatus === "verified")
      .reduce(
        (sum, n) => sum + Math.max(0, n.dailyMealCapacity - n.currentDemandMeals),
        0
      );

    return {
      available: available.length,
      accepted: accepted.length,
      pending: pending.length,
      activePickups: activePickups.length,
      mealsReceived,
      openCapacity,
    };
  }, [offers, pickups, ngos]);

  const enrichedOffers = useMemo(() => {
    const minQty = Number(minPortions) || 0;
    return offers
      .map((offer) => {
        const listing = listings.find((l) => l.id === offer.listingId);
        const ngo = ngos.find((n) => n.id === offer.ngoId);
        const remainingMin = listing
          ? getRemainingSafeMinutes(listing.expiresAt, nowMs)
          : 120;
        const travelMin = Math.max(5, Math.round(offer.distanceKm * 3.8 + 2));
        return { offer, listing, ngo, remainingMin, travelMin };
      })
      .filter(({ offer, listing, remainingMin }) => {
        if (!listing) return false;
        if (categoryFilter !== "all" && listing.category !== categoryFilter) {
          return false;
        }
        if (offer.requestedMeals < minQty) return false;
        if (safeWindowFilter === "under_2h" && remainingMin > 120) return false;
        if (safeWindowFilter === "over_2h" && remainingMin <= 120) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "nearest") return a.offer.distanceKm - b.offer.distanceKm;
        if (sortBy === "urgent") return a.remainingMin - b.remainingMin;
        return b.offer.aiMatchScore - a.offer.aiMatchScore;
      });
  }, [
    offers,
    listings,
    ngos,
    categoryFilter,
    minPortions,
    safeWindowFilter,
    sortBy,
    nowMs,
  ]);

  return (
    <>
      <PageHeader
        title="NGO Marketplace & Matching"
        description="Review AI-matched surplus food offers, capacity fit, and safe-use deadlines. Accepting locks the batch across the demo marketplace."
        action={
          <LinkButton to="/pickups" variant="outline">
            <Truck className="h-4 w-4" aria-hidden="true" />
            <span>Open Escalation &amp; Dispatch</span>
          </LinkButton>
        }
      />

      <section
        aria-label="NGO dashboard metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        <MetricTile
          label="Available offers"
          value={String(stats.available)}
          context="Active recommendations"
          icon={Sparkles}
        />
        <MetricTile
          label="Accepted offers"
          value={String(stats.accepted)}
          context="Locked for pickup"
          icon={CheckCircle2}
        />
        <MetricTile
          label="Pending responses"
          value={String(stats.pending)}
          context="8-min SLA active"
          icon={Clock}
        />
        <MetricTile
          label="Active pickups"
          value={String(stats.activePickups)}
          context="In courier transit"
          icon={Truck}
        />
        <MetricTile
          label="Meals received"
          value={String(stats.mealsReceived)}
          context="Verified demo deliveries"
          icon={Utensils}
        />
        <MetricTile
          label="Open NGO capacity"
          value={formatMeals(stats.openCapacity)}
          context="Across verified kitchens"
          icon={Building2}
        />
      </section>

      <section aria-label="Marketplace filters" className="space-y-4">
        <Card>
          <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                Sort offers
              </span>
              <Select
                value={sortBy}
                onValueChange={(v) => {
                  if (v) setSortBy(v as SortMode);
                }}
              >
                <SelectTrigger aria-label="Sort NGO offers">
                  <span>
                    {sortBy === "compatibility"
                      ? "Highest compatibility"
                      : sortBy === "nearest"
                        ? "Nearest distance"
                        : "Most urgent deadline"}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="compatibility">
                    Highest compatibility
                  </SelectItem>
                  <SelectItem value="nearest">Nearest distance</SelectItem>
                  <SelectItem value="urgent">Most urgent deadline</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                Food type
              </span>
              <Select
                value={categoryFilter}
                onValueChange={(v) => {
                  if (v) setCategoryFilter(v as FoodCategory | "all");
                }}
              >
                <SelectTrigger aria-label="Filter by food type">
                  <span>
                    {categoryFilter === "all"
                      ? "All food categories"
                      : FOOD_CATEGORY_LABELS[categoryFilter]}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All food categories</SelectItem>
                  {(
                    Object.keys(FOOD_CATEGORY_LABELS) as FoodCategory[]
                  ).map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {FOOD_CATEGORY_LABELS[cat]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                Minimum quantity
              </span>
              <Select
                value={minPortions}
                onValueChange={(v) => {
                  if (v) setMinPortions(v);
                }}
              >
                <SelectTrigger aria-label="Filter by minimum portions">
                  <span>
                    {minPortions === "0"
                      ? "Any portion count"
                      : `${minPortions}+ portions`}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Any portion count</SelectItem>
                  <SelectItem value="75">75+ portions</SelectItem>
                  <SelectItem value="100">100+ portions</SelectItem>
                  <SelectItem value="150">150+ portions</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                Safe window
              </span>
              <Select
                value={safeWindowFilter}
                onValueChange={(v) => {
                  if (v) setSafeWindowFilter(v as SafeWindowFilter);
                }}
              >
                <SelectTrigger aria-label="Filter by safe window">
                  <span>
                    {safeWindowFilter === "all"
                      ? "All safe windows"
                      : safeWindowFilter === "under_2h"
                        ? "Urgent (< 2 hours)"
                        : "2+ hours remaining"}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All safe windows</SelectItem>
                  <SelectItem value="under_2h">Urgent (&lt; 2 hours)</SelectItem>
                  <SelectItem value="over_2h">2+ hours remaining</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">
          {enrichedOffers.map(({ offer, listing, ngo, travelMin }) => {
            if (!listing) return null;
            const listingAcceptedElsewhere = offers.some(
              (o) =>
                o.listingId === offer.listingId &&
                o.status === "accepted" &&
                o.id !== offer.id
            );
            const canRespond =
              (offer.status === "pending" || offer.status === "recommended") &&
              !listingAcceptedElsewhere;

            return (
              <Card key={offer.id} className="flex flex-col justify-between overflow-hidden">
                <div>
                  {listing.imageUrl ? (
                    <div className="border-b border-border bg-muted/30">
                      <img
                        src={listing.imageUrl}
                        alt={listing.title}
                        className="aspect-[16/7] w-full object-cover"
                      />
                    </div>
                  ) : null}

                  <CardHeader className="gap-2 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge kind="offer" status={offer.status} />
                      <div className="flex items-center gap-1.5">
                        <Badge variant="primary" className="font-mono tabular-nums">
                          {offer.aiMatchScore.toFixed(1)}% match
                        </Badge>
                        <SafeWindowCountdown
                          expiresAt={listing.expiresAt}
                          status={listing.status}
                        />
                      </div>
                    </div>
                    <CardTitle className="leading-snug">
                      {listing.title}
                    </CardTitle>
                    <CardDescription>
                      {listing.donorName} ({listing.district}) → Target:{" "}
                      <span className="font-medium text-foreground">
                        {offer.ngoName}
                      </span>
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5 rounded-lg bg-muted/45 p-3 text-xs">
                      <div>
                        <span className="text-muted-foreground">Volume: </span>
                        <span className="font-semibold text-foreground">
                          {formatMeals(listing.estimatedMeals)} (
                          {formatWeightKg(listing.quantityKg)})
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-muted-foreground">Diet: </span>
                        <span className="font-medium text-foreground">
                          {listing.dietaryPreference === "veg"
                            ? "Veg"
                            : listing.dietaryPreference === "non_veg"
                              ? "Non-veg"
                              : "Mixed Veg/Non-Veg"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Navigation className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                        <span>
                          {offer.distanceKm.toFixed(1)} km ({travelMin} min ETA)
                        </span>
                      </div>
                      <div className="text-right text-muted-foreground">
                        Capacity fit:{" "}
                        {ngo
                          ? `${ngo.dailyMealCapacity - ngo.currentDemandMeals} open`
                          : "Verified"}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {offer.matchFactors.map((factor) => (
                        <Badge
                          key={factor.label}
                          variant="outline"
                          className="text-xs"
                        >
                          {factor.label}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canRespond}
                      onClick={() => {
                        const res = acceptOffer(offer.id);
                        if (res.ok) toast.success(res.message);
                        else toast.error(res.message);
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {offer.status === "accepted"
                          ? "Accepted"
                          : listingAcceptedElsewhere
                            ? "Claimed by another NGO"
                            : "Accept offer"}
                      </span>
                    </Button>

                    {canRespond ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const res = declineOffer(offer.id);
                          if (res.ok) toast.info(res.message);
                          else toast.warning(res.message);
                        }}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject &amp; escalate</span>
                      </Button>
                    ) : null}
                  </div>

                  <LinkButton
                    to={`/ngo/offers/${offer.id}`}
                    variant="ghost"
                    size="sm"
                  >
                    <span>Offer details</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </LinkButton>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </section>

      <section aria-label="Verified NGO partners" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Registered NGO &amp; community kitchen directory (Demo)
          </h2>
          <Link
            to="/admin/ngos"
            className="text-xs font-medium text-forest hover:underline"
          >
            Manage NGO verification in Admin
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {ngos.map((ngo) => (
            <NgoOrganizationCard key={ngo.id} ngo={ngo} />
          ))}
        </div>
      </section>
    </>
  );
}
