import {
  ArrowLeftRight,
  ArrowRight,
  Building2,
  HandHeart,
  Leaf,
  PackagePlus,
  Plus,
  Shield,
  ShieldCheck,
  Truck,
  Utensils,
} from "lucide-react";
import {
  LinkButton,
  MetricTile,
  PageHeader,
  SafeWindowCountdown,
} from "@/components/common";
import { DonorListingTable } from "@/components/donor";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import { mockWinterImpactSummary } from "@/data";

const ROLE_MODULES = [
  {
    title: "Donor Surplus",
    description:
      "Voice, photo, and manual food intake with safe-use countdowns and donor pickup OTPs.",
    to: "/donor",
    icon: PackagePlus,
  },
  {
    title: "NGO Marketplace",
    description:
      "Review AI-ranked offers, capacity fit, and accept or escalate surplus batches.",
    to: "/ngo",
    icon: Building2,
  },
  {
    title: "Escalation & Dispatch",
    description:
      "Demonstrate automatic NGO offer escalation and monitor courier pickup routes.",
    to: "/pickups",
    icon: Truck,
  },
  {
    title: "Volunteer Courier Hub",
    description:
      "Verify 6-digit pickup and delivery OTPs with handoff photo proof upload.",
    to: "/volunteer",
    icon: HandHeart,
  },
  {
    title: "Impact Analytics",
    description:
      "Simulated rescue volume trends and 100-listing matching algorithm comparison.",
    to: "/impact",
    icon: Leaf,
  },
  {
    title: "Admin Governance",
    description:
      "Verify NGO documents, audit flagged listings, and monitor active escalation timers.",
    to: "/admin",
    icon: Shield,
  },
];

export function OverviewPage() {
  const { listings, ngos, pickups, escalations, completedImpactBonus } =
    useFoodRescueStore();

  const totalMeals =
    mockWinterImpactSummary.totalMealsRescued + completedImpactBonus.meals;
  const totalKg =
    mockWinterImpactSummary.totalWeightKg + completedImpactBonus.weightKg;
  const verifiedNgos = ngos.filter(
    (n) => n.verificationStatus === "verified"
  ).length;
  const activePickupsCount = pickups.filter(
    (p) => p.status !== "delivered"
  ).length;

  const flagshipListing = listings.find((l) => l.id === "lst-vad-200") ?? listings[0];
  const flagshipEscalation = flagshipListing
    ? escalations[flagshipListing.id]
    : undefined;

  return (
    <>
      <PageHeader
        title="FoodRescue AI Operations Overview"
        description="Unified command view across donor intake, AI NGO matching, automatic offer escalation, dual-OTP pickups, and simulated impact."
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/pickups" variant="outline" size="sm">
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              <span>Escalation Demo</span>
            </LinkButton>
            <LinkButton to="/donor/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Start a Food Rescue</span>
            </LinkButton>
          </div>
        }
      />

      <section
        aria-label="Live demo operational metrics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricTile
          label="Simulated meals rescued"
          value={totalMeals.toLocaleString()}
          deltaLabel={
            completedImpactBonus.meals > 0
              ? `+${completedImpactBonus.meals} verified this session`
              : "Illustrative demo ledger"
          }
          deltaDirection={completedImpactBonus.meals > 0 ? "up" : "neutral"}
          context="Updates live on delivery confirmation"
          icon={Utensils}
        />
        <MetricTile
          label="Surplus food diverted"
          value={`${Math.round(totalKg).toLocaleString()} kg`}
          context="Across prepared meals & produce"
          icon={PackagePlus}
        />
        <MetricTile
          label="Verified NGO partners"
          value={String(verifiedNgos)}
          context={`${ngos.length} total organizations in demo`}
          icon={ShieldCheck}
        />
        <MetricTile
          label="Active courier pickups"
          value={String(activePickupsCount)}
          context={`${pickups.length} total dispatch routes`}
          icon={Truck}
        />
      </section>

      {flagshipListing ? (
        <Card className="border-forest/30 bg-sage-tint/25">
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">Flagship Demo Scenario</Badge>
                <SafeWindowCountdown
                  expiresAt={flagshipListing.expiresAt}
                  status={flagshipListing.status}
                />
              </div>
              <CardTitle className="text-lg">{flagshipListing.title}</CardTitle>
              <CardDescription>
                {flagshipListing.donorName} ({flagshipListing.district}) —{" "}
                {flagshipEscalation
                  ? `Current escalation receiver: ${flagshipEscalation.currentNgoName ?? "Pending"}`
                  : "Ready for dispatch"}
              </CardDescription>
            </div>

            <div className="flex flex-wrap gap-2">
              <LinkButton
                to={`/donor/listings/${flagshipListing.id}`}
                size="sm"
              >
                <span>Open Live Rescue</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            </div>
          </CardHeader>
        </Card>
      ) : null}

      <section aria-label="Active surplus queue" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Active &amp; recent surplus batches
            </h2>
            <p className="text-sm text-muted-foreground">
              Synchronized across Donor, NGO, Volunteer, and Admin demo state.
            </p>
          </div>
          <LinkButton to="/donor" variant="outline" size="sm">
            <span>Manage all listings</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </LinkButton>
        </div>

        <DonorListingTable listings={listings} />
      </section>

      <section aria-label="Role workspaces" className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Role-based workspaces
          </h2>
          <p className="text-sm text-muted-foreground">
            Jump directly into any participant view or governance module.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ROLE_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Card key={mod.to} interactive>
                <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-tint text-forest">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <CardTitle>{mod.title}</CardTitle>
                      <CardDescription>{mod.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <LinkButton to={mod.to} variant="secondary" size="sm">
                    <span>Open workspace</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </LinkButton>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </>
  );
}
