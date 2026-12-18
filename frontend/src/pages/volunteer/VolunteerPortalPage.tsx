import { HandHeart } from "lucide-react";
import { ModulePlaceholderCard, PageHeader } from "@/components/common";
import { PickupRouteCard } from "@/components/pickup";
import { mockPickups } from "@/data";

export function VolunteerPortalPage() {
  return (
    <>
      <PageHeader
        title="Volunteer Courier Hub"
        description="Placeholder module for local volunteers claiming nearby surplus pickups and completing dual-OTP handovers."
      />

      <ModulePlaceholderCard
        title="Volunteer module starter route"
        summary="Build volunteer onboarding, open rescue route claims, and donor/NGO OTP entry screens here."
        ownerScope="Volunteer Module"
        icon={HandHeart}
        plannedTasks={[
          "Claim nearby rescue dispatches by vehicle type",
          "Enter donor-side pickup OTP at collection",
          "Enter NGO-side delivery OTP at shelter drop-off",
          "Track completed volunteer rescues and hours",
        ]}
      />

      <section aria-label="Sample volunteer routes" className="grid gap-4 md:grid-cols-2">
        {mockPickups.slice(0, 2).map((pickup) => (
          <PickupRouteCard key={pickup.id} pickup={pickup} />
        ))}
      </section>
    </>
  );
}
