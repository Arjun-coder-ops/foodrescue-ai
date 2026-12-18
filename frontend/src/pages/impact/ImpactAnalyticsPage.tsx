import { BarChart3 } from "lucide-react";
import { ModulePlaceholderCard, PageHeader } from "@/components/common";
import { CategoryBreakdownCard, ImpactTrendChart } from "@/components/impact";
import { mockWinterImpactSummary } from "@/data";

export function ImpactAnalyticsPage() {
  return (
    <>
      <PageHeader
        title="Impact Analytics"
        description="Placeholder module for winter meal recovery trends, landfill diversion weight, and CO₂e reporting."
      />

      <ModulePlaceholderCard
        title="Impact reporting starter route"
        summary="Extend Recharts visualizations and date-range filters for donor CSR and city impact reports."
        ownerScope="Impact Module"
        icon={BarChart3}
        plannedTasks={[
          "Add time-range switcher (7d / 30d / Winter season)",
          "Break down impact by donor venue and NGO partner",
          "Visualize CO₂e saved alongside meals rescued",
          "Export winter impact summary snapshot",
        ]}
      />

      <section aria-label="Impact preview charts" className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ImpactTrendChart data={mockWinterImpactSummary.dailySeries} />
        </div>
        <CategoryBreakdownCard
          categories={mockWinterImpactSummary.categoryBreakdown}
        />
      </section>
    </>
  );
}
