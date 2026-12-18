import { Building2 } from "lucide-react";
import { ModulePlaceholderCard, PageHeader } from "@/components/common";
import { NgoOrganizationCard, RescueOfferCard } from "@/components/ngo";
import { mockNgos, mockRescueOffers } from "@/data";

export function NgoMarketplacePage() {
  return (
    <>
      <PageHeader
        title="NGO Matching"
        description="Placeholder module for verified shelters and community kitchens reviewing AI-matched surplus offers."
      />

      <ModulePlaceholderCard
        title="NGO & AI matching starter route"
        summary="Connect verified NGOs with nearby surplus listings based on capacity, cold storage, and dietary needs."
        ownerScope="NGO Module"
        icon={Building2}
        plannedTasks={[
          "Accept or decline AI-recommended rescue offers",
          "Filter surplus by halal, vegetarian, or hot-hold fit",
          "Update nightly shelter meal capacity & storage",
          "Display verified NGO directory and onboarding status",
        ]}
      />

      <section aria-label="Sample rescue offers" className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Sample rescue offers
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mockRescueOffers.map((offer) => (
            <RescueOfferCard key={offer.id} offer={offer} />
          ))}
        </div>
      </section>

      <section aria-label="Verified NGO partners" className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Sample verified NGOs
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {mockNgos.slice(0, 2).map((ngo) => (
            <NgoOrganizationCard key={ngo.id} ngo={ngo} />
          ))}
        </div>
      </section>
    </>
  );
}
