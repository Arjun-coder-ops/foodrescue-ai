import { ArrowLeft, ClipboardList } from "lucide-react";
import { LinkButton, ModulePlaceholderCard, PageHeader } from "@/components/common";

export function NewListingPage() {
  return (
    <>
      <PageHeader
        title="Post Surplus Food"
        description="Placeholder route for creating a new winter surplus listing with food safety and pickup window details."
        action={
          <LinkButton to="/donor" variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Donor Surplus
          </LinkButton>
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
