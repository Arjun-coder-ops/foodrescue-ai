import { useMemo, useState } from "react";
import { CheckCircle2, Clock, HandHeart, Truck } from "lucide-react";
import { MetricTile, PageHeader } from "@/components/common";
import { OtpVerificationConsole, PickupRouteCard } from "@/components/pickup";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFoodRescueStore } from "@/context/DemoStoreContext";

type VolunteerTab = "active" | "completed";

export function VolunteerPortalPage() {
  const { pickups, claimPickup, verifyPickupOtp, verifyDeliveryWithProof } =
    useFoodRescueStore();
  const [tab, setTab] = useState<VolunteerTab>("active");

  const { activePickups, completedPickups, assignedCount, availableCount } =
    useMemo(() => {
      const active = pickups.filter((p) => p.status !== "delivered");
      const completed = pickups.filter((p) => p.status === "delivered");
      const assigned = active.filter((p) => p.status !== "scheduled");
      const available = active.filter((p) => p.status === "scheduled");
      return {
        activePickups: active,
        completedPickups: completed,
        assignedCount: assigned.length,
        availableCount: available.length,
      };
    }, [pickups]);

  const visiblePickups = tab === "active" ? activePickups : completedPickups;

  return (
    <>
      <PageHeader
        title="Volunteer Courier Hub"
        description="Claim assigned surplus pickups, verify 6-digit Donor Pickup & NGO Delivery OTPs, and attach handoff photo proof (UI prototype)."
      />

      <section
        aria-label="Volunteer metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <MetricTile
          label="Available pickups"
          value={String(availableCount)}
          context="Ready for claim"
          icon={Clock}
        />
        <MetricTile
          label="Assigned routes"
          value={String(assignedCount)}
          context="Active courier runs"
          icon={Truck}
        />
        <MetricTile
          label="Completed deliveries"
          value={String(completedPickups.length)}
          context="Dual-OTP & photo verified"
          icon={CheckCircle2}
        />
        <MetricTile
          label="Upcoming tasks"
          value={String(activePickups.length)}
          context="Before safe-use deadlines"
          icon={HandHeart}
        />
      </section>

      <section aria-label="Volunteer rescue workflows" className="space-y-4">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as VolunteerTab)}
          className="w-fit"
        >
          <TabsList aria-label="Filter volunteer pickups">
            <TabsTrigger value="active">
              Active &amp; Upcoming ({activePickups.length})
            </TabsTrigger>
            <TabsTrigger value="completed">
              Rescue History ({completedPickups.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {visiblePickups.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {tab === "active"
                  ? "No active volunteer pickups right now"
                  : "No completed deliveries yet"}
              </CardTitle>
              <CardDescription>
                Accept a rescue offer in the NGO Marketplace to generate a new
                volunteer pickup assignment.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="space-y-6">
            {visiblePickups.map((pickup) => (
              <OtpVerificationConsole
                key={pickup.id}
                pickup={pickup}
                onClaimPickup={claimPickup}
                onVerifyPickupOtp={verifyPickupOtp}
                onVerifyDelivery={verifyDeliveryWithProof}
              />
            ))}
          </div>
        )}
      </section>

      {completedPickups.length > 0 && tab === "active" ? (
        <section aria-label="Completed rescue summary" className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Recent rescue history
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {completedPickups.map((pickup) => (
              <PickupRouteCard key={pickup.id} pickup={pickup} />
            ))}
          </div>
          <Card className="bg-muted/30 shadow-none">
            <CardContent className="py-3 text-xs text-muted-foreground">
              Client-side OTP codes are UI prototypes only; production
              authentication and verification require Cognito + API Gateway
              Lambda enforcement.
            </CardContent>
          </Card>
        </section>
      ) : null}
    </>
  );
}
