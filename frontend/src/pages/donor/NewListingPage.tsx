import { Link } from "react-router-dom";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { ModulePlaceholderCard, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";

export function NewListingPage() {
  return (
    <>
      <PageHeader
        title="Post Surplus Food"
        description="Placeholder route for creating a new winter surplus listing with food safety and pickup window details."
        action={
          <Button asChild variant="outline">
            <Link to="/donor">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Donor Surplus
            </Link>
          </Button>
        }
      />

      <ModulePlaceholderCard
        title="Surplus intake workflow placeholder"
        summary="Implement the FoodListing creation form using installed shadcn Form, Input, Select, and DatePicker components."
        ownerScope="Donor Intake"
        icon={ClipboardList}
        plannedTasks={[
          "Meal count, weight (kg), and packaging inputs",
          "Thermal storage mode and temperature target",
          "Dietary tags & allergen declarations",
          "Pickup window selector and address confirmation",
        ]}
      />
    </>
  );
}
