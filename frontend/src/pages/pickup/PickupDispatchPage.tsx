import { Truck } from "lucide-react";
import { ModulePlaceholderCard, PageHeader } from "@/components/common";
import { PickupRouteCard } from "@/components/pickup";
import { mockPickups } from "@/data";

export function PickupDispatchPage() {
  return (
    <>
      <PageHeader
        title="Pickup Dispatch"
        description="Placeholder module for winter cold-chain logistics, courier routing, and thermal handoff verification."
      />

      <ModulePlaceholderCard
        title="Pickup logistics starter route"
        summary="Build active courier dispatch boards, thermal compliance logs, and delivery confirmation checkpoints."
        ownerScope="Pickup Module"
        icon={Truck}
        plannedTasks={[
          "Assign thermal vans to accepted rescue offers",
          "Track live pickup checkpoints and ETAs",
          "Record hot-hold / chilled loading temperatures",
          "Handle delivery confirmation or delay alerts",
        ]}
      />

      <section aria-label="Sample active pickups" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {mockPickups.map((pickup) => (
          <PickupRouteCard key={pickup.id} pickup={pickup} />
        ))}
      </section>
    </>
  );
}
