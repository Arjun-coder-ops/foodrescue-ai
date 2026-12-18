import { Link } from "react-router-dom";
import { PackagePlus, Plus } from "lucide-react";
import { ModulePlaceholderCard, PageHeader } from "@/components/common";
import { DonorListingCard } from "@/components/donor";
import { Button } from "@/components/ui/button";
import { mockFoodListings } from "@/data";

export function DonorDashboardPage() {
  return (
    <>
      <PageHeader
        title="Donor Surplus"
        description="Placeholder module for restaurants, hotels, caterers, and event organizers managing surplus batches."
        action={
          <Button asChild>
            <Link to="/donor/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Post surplus food
            </Link>
          </Button>
        }
      />

      <ModulePlaceholderCard
        title="Donor module starter route"
        summary="Build surplus batch creation, expiry countdowns, and donor confirmation flows here."
        ownerScope="Donor Module"
        icon={PackagePlus}
        plannedTasks={[
          "Filter surplus listings by storage & status",
          "Build multi-field surplus intake form at /donor/new",
          "Show incoming NGO rescue offers per batch",
          "Wire donor batch edits and cancellation actions",
        ]}
      />

      <section aria-label="Sample donor listings" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {mockFoodListings.slice(0, 3).map((listing) => (
          <DonorListingCard key={listing.id} listing={listing} />
        ))}
      </section>
    </>
  );
}
