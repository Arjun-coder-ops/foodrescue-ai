import { useContext, useState } from "react";
import { ArrowLeftRight, Truck } from "lucide-react";
import { toast } from "sonner";
import {
  EscalationWorkflowPanel,
  LinkButton,
  PageHeader,
  SafeWindowCountdown,
  StatusBadge,
} from "@/components/common";
import { NgoRescueDispatchView } from "@/components/ngo";
import { PickupRouteCard } from "@/components/pickup";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { AuthContext } from "@/context/AuthContext";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import { VolunteerPortalPage } from "@/pages/volunteer/VolunteerPortalPage";
import type { VolunteerApiClient } from "@/services/volunteer-api";

function LegacyNonNgoPickupDispatchView() {
  const {
    listings,
    offers,
    pickups,
    escalations,
    advanceEscalation,
    acceptOffer,
  } = useFoodRescueStore();

  const escalationKeys = Object.keys(escalations);
  const [selectedListingId, setSelectedListingId] = useState<string>(
    escalationKeys[0] ?? "lst-vad-200"
  );

  const currentListingId = escalations[selectedListingId]
    ? selectedListingId
    : escalationKeys[0];
  const activeWorkflow = currentListingId
    ? escalations[currentListingId]
    : undefined;
  const activeListing = currentListingId
    ? listings.find((l) => l.id === currentListingId)
    : undefined;
  const activeOffer = currentListingId
    ? offers.find(
        (o) => o.listingId === currentListingId && o.status === "pending"
      )
    : undefined;

  return (
    <>
      <PageHeader
        title="Escalation & Pickup Dispatch"
        description="Demonstrate automatic NGO offer escalation and monitor active insulated pickup routes (simulated Step Functions boundary)."
        action={
          <LinkButton to="/volunteer" variant="outline">
            <Truck className="h-4 w-4" aria-hidden="true" />
            <span>Open Volunteer OTP Portal</span>
          </LinkButton>
        }
      />

      <section aria-label="Automatic escalation simulator" className="space-y-4">
        <Card>
          <CardHeader className="gap-3 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ArrowLeftRight
                    className="h-4 w-4 text-forest"
                    aria-hidden="true"
                  />
                  <span>Select Rescue Batch for Escalation Demo</span>
                </CardTitle>
                <CardDescription>
                  Step through unanswered NGO timeouts without waiting 8 minutes.
                </CardDescription>
              </div>
              <Badge variant="secondary">Deterministic simulation</Badge>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="w-full max-w-md">
                <Select
                  value={currentListingId ?? ""}
                  onValueChange={(v) => {
                    if (v) setSelectedListingId(v);
                  }}
                >
                  <SelectTrigger aria-label="Select rescue listing workflow">
                    <span>
                      {activeListing
                        ? `${activeListing.title} (${activeListing.estimatedMeals} meals)`
                        : "Select listing"}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {escalationKeys.map((lid) => {
                      const lst = listings.find((l) => l.id === lid);
                      return (
                        <SelectItem key={lid} value={lid}>
                          {lst
                            ? `${lst.title} (${lst.estimatedMeals} meals)`
                            : lid}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              {activeListing ? (
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge kind="listing" status={activeListing.status} />
                  <SafeWindowCountdown
                    expiresAt={activeListing.expiresAt}
                    status={activeListing.status}
                  />
                </div>
              ) : null}
            </div>
          </CardHeader>
        </Card>

        {activeWorkflow ? (
          <EscalationWorkflowPanel
            workflow={activeWorkflow}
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
      </section>

      <section aria-label="Pickup dispatch routes" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Courier pickup routes ({pickups.length})
          </h2>
          <LinkButton to="/volunteer" size="sm" variant="ghost">
            Verify pickup &amp; delivery OTPs in Volunteer Portal
          </LinkButton>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pickups.map((pickup) => (
            <PickupRouteCard key={pickup.id} pickup={pickup} />
          ))}
        </div>
      </section>
    </>
  );
}

export interface PickupDispatchPageProps {
  readonly volunteerApi?: VolunteerApiClient;
}

export function PickupDispatchPage(props: PickupDispatchPageProps = {}) {
  const auth = useContext(AuthContext);
  if (auth?.user?.role === "ngo") {
    return <NgoRescueDispatchView />;
  }
  if (auth?.user?.role === "volunteer") {
    return <VolunteerPortalPage volunteerApi={props.volunteerApi} />;
  }
  return <LegacyNonNgoPickupDispatchView />;
}
