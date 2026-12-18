import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  PackagePlus,
  Shield,
  Truck,
} from "lucide-react";
import {
  LinkButton,
  MetricTile,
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
import { AWS_INTEGRATION_BOUNDARIES } from "@/services/foodrescue-api";

export function AdminDashboardPage() {
  const { ngos, listings, offers, pickups, escalations } = useFoodRescueStore();

  const pendingNgos = ngos.filter(
    (n) => n.verificationStatus === "pending_review"
  );
  const activeListings = listings.filter(
    (l) => l.status !== "rescued" && l.status !== "expired"
  );
  const expiredListings = listings.filter((l) => l.status === "expired");
  const completedRescues = listings.filter((l) => l.status === "rescued");
  const pendingOffers = offers.filter((o) => o.status === "pending");
  const escalationList = Object.values(escalations);

  return (
    <>
      <PageHeader
        title="Admin Operations Console"
        description="Monitor NGO verifications, simulated escalation workflows, expiring surplus batches, and AWS integration boundaries."
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/admin/ngos" variant="outline" size="sm">
              NGO Verification ({pendingNgos.length})
            </LinkButton>
            <LinkButton to="/admin/listings" size="sm">
              Listing Management
            </LinkButton>
          </div>
        }
      />

      <section
        aria-label="Admin overview KPIs"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        <MetricTile
          label="Registered NGOs"
          value={String(ngos.length)}
          context="Demo partner roster"
          icon={Building2}
        />
        <MetricTile
          label="Pending NGO review"
          value={String(pendingNgos.length)}
          context="Awaiting admin approval"
          icon={Shield}
        />
        <MetricTile
          label="Active listings"
          value={String(activeListings.length)}
          context="In matching or transit"
          icon={PackagePlus}
        />
        <MetricTile
          label="Expired listings"
          value={String(expiredListings.length)}
          context="Blocked past safe window"
          icon={AlertTriangle}
        />
        <MetricTile
          label="Completed rescues"
          value={String(completedRescues.length)}
          context="Verified deliveries"
          icon={CheckCircle2}
        />
        <MetricTile
          label="Volunteer routes"
          value={String(pickups.length)}
          context="Assigned & delivered"
          icon={Truck}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base">
                Simulated Escalation Workflows
              </CardTitle>
              <CardDescription>
                Frontend state simulation (Step Functions / EventBridge boundary)
              </CardDescription>
            </div>
            <LinkButton to="/pickups" variant="ghost" size="sm">
              <span>Inspect</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </LinkButton>
          </CardHeader>
          <CardContent className="space-y-3">
            {escalationList.map((esc) => {
              const listing = listings.find((l) => l.id === esc.listingId);
              return (
                <div
                  key={esc.listingId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/35 p-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <Link
                      to={`/donor/listings/${esc.listingId}`}
                      className="font-semibold text-foreground hover:text-forest hover:underline"
                    >
                      {listing?.title ?? esc.listingId}
                    </Link>
                    <div className="text-muted-foreground">
                      Current receiver: {esc.currentNgoName ?? "None"} (
                      {esc.events.length} events logged)
                    </div>
                  </div>
                  <Badge variant="outline">{esc.status}</Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base">
                Offers Awaiting Response &amp; Expiring Batches
              </CardTitle>
              <CardDescription>
                Real-time frontend queue monitoring
              </CardDescription>
            </div>
            <Badge variant="warning">{pendingOffers.length} pending</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeListings.slice(0, 4).map((listing) => (
              <div
                key={listing.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/35 p-3 text-xs"
              >
                <div className="space-y-0.5">
                  <Link
                    to={`/donor/listings/${listing.id}`}
                    className="font-semibold text-foreground hover:text-forest hover:underline"
                  >
                    {listing.title}
                  </Link>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>{listing.donorName}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge kind="listing" status={listing.status} />
                  <SafeWindowCountdown
                    expiresAt={listing.expiresAt}
                    status={listing.status}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            AWS Backend Integration Boundaries (Phase 3 Planned)
          </CardTitle>
          <CardDescription>
            All current operations run through local deterministic demo services
            without live AWS SDK calls.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {AWS_INTEGRATION_BOUNDARIES.map((item) => (
            <div
              key={item.area}
              className="space-y-1 rounded-lg border border-border bg-muted/30 p-3 text-xs"
            >
              <div className="font-semibold text-foreground">{item.area}</div>
              <div className="text-forest">{item.target}</div>
              <div className="text-muted-foreground">{item.status}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
