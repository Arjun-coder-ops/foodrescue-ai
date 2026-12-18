import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ArrowLeft,
  KeyRound,
  MapPin,
  Thermometer,
  Truck,
  Utensils,
} from "lucide-react";
import { toast } from "sonner";
import {
  EscalationWorkflowPanel,
  LinkButton,
  MatchingBreakdownPanel,
  PageHeader,
  SafeWindowCountdown,
  StatusBadge,
} from "@/components/common";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import {
  FOOD_CATEGORY_LABELS,
  STORAGE_LABELS,
  formatMeals,
  formatWeightKg,
} from "@/lib/formatters";
import { evaluateNgoMatchesForListing } from "@/lib/matching-engine";

export function ListingDetailPage() {
  const { id } = useParams();
  const {
    listings,
    ngos,
    offers,
    pickups,
    escalations,
    advanceEscalation,
    acceptOffer,
  } = useFoodRescueStore();
  const [nowMs] = useState(() => Date.now());

  const listing = listings.find((l) => l.id === id);

  const matchingResults = useMemo(() => {
    if (!listing) return [];
    return evaluateNgoMatchesForListing(listing, ngos, {
      referenceNowMs: nowMs,
    });
  }, [listing, ngos, nowMs]);

  if (!listing) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Listing not found</CardTitle>
          <CardDescription>
            The requested surplus batch could not be found in demo state.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LinkButton to="/donor" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to Donor Surplus</span>
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  const workflow = escalations[listing.id];
  const activeOffer = offers.find(
    (o) => o.listingId === listing.id && o.status === "pending"
  );
  const pickup = pickups.find((p) => p.listingId === listing.id);

  return (
    <>
      <PageHeader
        title={listing.title}
        description={`${listing.donorName} — ${listing.pickupAddress}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="listing" status={listing.status} />
            <SafeWindowCountdown
              expiresAt={listing.expiresAt}
              status={listing.status}
            />
            <LinkButton to="/donor" variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All listings</span>
            </LinkButton>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Surplus batch details</CardTitle>
            <CardDescription>{listing.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {listing.imageUrl ? (
              <div className="overflow-hidden rounded-lg border border-border">
                <img
                  src={listing.imageUrl}
                  alt={listing.title}
                  className="aspect-[16/9] max-h-60 w-full object-cover"
                />
              </div>
            ) : null}

            <div className="grid gap-3 rounded-lg bg-muted/40 p-4 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Utensils className="h-4 w-4 text-forest" aria-hidden="true" />
                <span className="font-semibold text-foreground">
                  {formatMeals(listing.estimatedMeals)} (
                  {formatWeightKg(listing.quantityKg)})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Thermometer
                  className="h-4 w-4 text-emerald"
                  aria-hidden="true"
                />
                <span>
                  {STORAGE_LABELS[listing.storage]} ({listing.targetTempCelsius})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-forest" aria-hidden="true" />
                <span>
                  {listing.district} — {listing.packagingSummary}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary">
                  {FOOD_CATEGORY_LABELS[listing.category]}
                </Badge>
                <Badge variant="outline">
                  {listing.dietaryPreference === "veg"
                    ? "Veg only"
                    : listing.dietaryPreference === "non_veg"
                      ? "Non-veg"
                      : "Veg & Non-veg"}
                </Badge>
              </div>
            </div>

            {listing.pickupInstructions ? (
              <div className="rounded-lg border border-border bg-ivory/50 p-3 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">
                  Pickup notes:{" "}
                </span>
                {listing.pickupInstructions}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-forest" aria-hidden="true" />
              <span>Donor Pickup OTP &amp; Dispatch</span>
            </CardTitle>
            <CardDescription>
              UI prototype code for volunteer verification at collection (not
              server-enforced auth).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border bg-sage-tint/45 p-4">
              <div>
                <div className="text-xs font-medium text-muted-foreground">
                  Donor pickup OTP
                </div>
                <div className="font-mono text-2xl font-semibold tracking-widest text-forest tabular-nums">
                  {listing.donorOtp ?? "482916"}
                </div>
              </div>
              <Badge variant="primary">Prototype code</Badge>
            </div>

            {pickup ? (
              <div className="space-y-2 rounded-lg border border-border bg-muted/35 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <Truck className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                    {pickup.courierName}
                  </span>
                  <StatusBadge kind="pickup" status={pickup.status} />
                </div>
                <div className="text-muted-foreground">
                  Delivering to {pickup.ngoName} ({pickup.vehicleLabel})
                </div>
                <LinkButton
                  to="/volunteer"
                  variant="outline"
                  size="sm"
                  className="mt-2 w-full"
                >
                  Open Volunteer Handover &amp; OTP Console
                </LinkButton>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
                Volunteer pickup will be created automatically as soon as an NGO
                accepts the active offer below.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {workflow ? (
        <EscalationWorkflowPanel
          workflow={workflow}
          onSimulateTimeout={(lid) => {
            const res = advanceEscalation(lid);
            if (res.ok) toast.info(res.message);
            else toast.warning(res.message);
          }}
          onAcceptActiveOffer={
            activeOffer
              ? () => {
                  const res = acceptOffer(activeOffer.id);
                  if (res.ok) toast.success(res.message);
                  else toast.error(res.message);
                }
              : undefined
          }
        />
      ) : null}

      <MatchingBreakdownPanel candidates={matchingResults} />
    </>
  );
}
