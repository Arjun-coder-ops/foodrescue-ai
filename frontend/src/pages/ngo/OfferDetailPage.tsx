import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Thermometer,
  Truck,
  XCircle,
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
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import {
  STORAGE_LABELS,
  formatMeals,
  formatWeightKg,
} from "@/lib/formatters";
import { evaluateNgoMatchesForListing } from "@/lib/matching-engine";

export function OfferDetailPage() {
  const { id } = useParams();
  const {
    offers,
    listings,
    ngos,
    pickups,
    escalations,
    acceptOffer,
    declineOffer,
    advanceEscalation,
  } = useFoodRescueStore();
  const [nowMs] = useState(() => Date.now());

  const offer = offers.find((o) => o.id === id);
  const listing = offer
    ? listings.find((l) => l.id === offer.listingId)
    : undefined;
  const ngo = offer ? ngos.find((n) => n.id === offer.ngoId) : undefined;

  const matches = useMemo(() => {
    if (!listing) return [];
    return evaluateNgoMatchesForListing(listing, ngos, {
      referenceNowMs: nowMs,
    });
  }, [listing, ngos, nowMs]);

  if (!offer || !listing) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Rescue offer not found</CardTitle>
          <CardDescription>
            Return to the NGO Marketplace to view active offers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LinkButton to="/ngo" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to NGO Marketplace</span>
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  const workflow = escalations[listing.id];
  const pickup = pickups.find((p) => p.listingId === listing.id);
  const claimedElsewhere = offers.some(
    (o) =>
      o.listingId === listing.id &&
      o.status === "accepted" &&
      o.id !== offer.id
  );
  const canAct =
    (offer.status === "pending" || offer.status === "recommended") &&
    !claimedElsewhere;

  return (
    <>
      <PageHeader
        title={`Offer for ${offer.ngoName}`}
        description={`${listing.title} from ${listing.donorName}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="offer" status={offer.status} />
            <SafeWindowCountdown
              expiresAt={listing.expiresAt}
              status={listing.status}
            />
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
              Food batch &amp; pickup instructions
            </CardTitle>
            <CardDescription>{listing.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {listing.imageUrl ? (
              <div className="overflow-hidden rounded-lg border border-border">
                <img
                  src={listing.imageUrl}
                  alt={listing.title}
                  className="aspect-[16/9] max-h-56 w-full object-cover"
                />
              </div>
            ) : null}

            <div className="grid gap-3 rounded-lg bg-muted/40 p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">Portions: </span>
                <span className="font-semibold text-foreground">
                  {formatMeals(listing.estimatedMeals)} (
                  {formatWeightKg(listing.quantityKg)})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Thermometer className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
                <span>
                  {STORAGE_LABELS[listing.storage]} ({listing.targetTempCelsius})
                </span>
              </div>
              <div className="flex items-center gap-1.5 sm:col-span-2">
                <MapPin className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                <span>{listing.pickupAddress}</span>
              </div>
            </div>

            {listing.pickupInstructions ? (
              <div className="rounded-lg border border-border bg-ivory/60 p-3 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">
                  Loading instructions:{" "}
                </span>
                {listing.pickupInstructions}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">NGO response &amp; assignment</CardTitle>
            <CardDescription>
              Demo state only — accepting locks this listing locally so no other
              NGO can claim it.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/35 p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">
                  {offer.ngoName}
                </span>
                <Badge variant="primary" className="font-mono">
                  {offer.aiMatchScore.toFixed(1)}% score
                </Badge>
              </div>
              <div className="text-muted-foreground">
                Distance: {offer.distanceKm.toFixed(1)} km — Open capacity:{" "}
                {ngo
                  ? `${ngo.dailyMealCapacity - ngo.currentDemandMeals} meals`
                  : "Verified"}
              </div>
            </div>

            {canAct ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={() => {
                    const res = acceptOffer(offer.id);
                    if (res.ok) toast.success(res.message);
                    else toast.error(res.message);
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Accept Offer</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const res = declineOffer(offer.id);
                    if (res.ok) toast.info(res.message);
                    else toast.warning(res.message);
                  }}
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Reject &amp; Escalate</span>
                </Button>
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-sage-tint/45 p-3 text-xs text-foreground">
                {claimedElsewhere
                  ? "This listing was already claimed by another NGO in the demo state."
                  : `Offer status: ${offer.status}.`}
              </div>
            )}

            {pickup ? (
              <div className="space-y-2 rounded-lg border border-emerald/30 bg-emerald-tint/40 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <Truck className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                    Volunteer assigned: {pickup.courierName}
                  </span>
                  <StatusBadge kind="pickup" status={pickup.status} />
                </div>
                <p className="text-muted-foreground">{pickup.vehicleLabel}</p>
                <LinkButton to="/volunteer" size="sm" variant="outline" className="w-full">
                  Track Pickup &amp; Delivery OTP
                </LinkButton>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Volunteer assignment status: Pending NGO acceptance.
              </p>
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
        />
      ) : null}

      <MatchingBreakdownPanel candidates={matches} />
    </>
  );
}
