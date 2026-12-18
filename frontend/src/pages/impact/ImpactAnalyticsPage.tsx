import { useMemo, useState } from "react";
import { Building2, CheckCircle2, Leaf, PackagePlus, Truck, Utensils } from "lucide-react";
import { MetricTile, PageHeader } from "@/components/common";
import {
  AlgorithmComparisonCard,
  CategoryBreakdownCard,
  ImpactTrendChart,
} from "@/components/impact";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import { mockWinterImpactSummary } from "@/data";
import { runDeterministicCitySimulation } from "@/lib/matching-engine";

export function ImpactAnalyticsPage() {
  const { completedImpactBonus, listings, ngos, pickups } = useFoodRescueStore();
  const [range, setRange] = useState<"7d" | "30d">("7d");

  const simulation = useMemo(() => runDeterministicCitySimulation(), []);

  const totalMeals =
    mockWinterImpactSummary.totalMealsRescued + completedImpactBonus.meals;
  const totalKg =
    mockWinterImpactSummary.totalWeightKg + completedImpactBonus.weightKg;
  const totalCo2Kg = Math.round(totalKg * 2.5);
  const completedPickupsCount =
    pickups.filter((p) => p.status === "delivered").length + 142;

  const series = useMemo(() => {
    const base = mockWinterImpactSummary.dailySeries;
    if (range === "7d") {
      return base.map((point, idx) =>
        idx === base.length - 1
          ? {
              ...point,
              mealsRescued: point.mealsRescued + completedImpactBonus.meals,
            }
          : point
      );
    }
    return [
      { dateLabel: "Wk 1", mealsRescued: 1840, foodWeightKg: 702, co2PreventedKg: 1755 },
      { dateLabel: "Wk 2", mealsRescued: 2190, foodWeightKg: 836, co2PreventedKg: 2090 },
      { dateLabel: "Wk 3", mealsRescued: 2510, foodWeightKg: 960, co2PreventedKg: 2400 },
      {
        dateLabel: "Wk 4 (Current)",
        mealsRescued: totalMeals - 1840,
        foodWeightKg: totalKg,
        co2PreventedKg: totalCo2Kg,
      },
    ];
  }, [range, completedImpactBonus.meals, totalMeals, totalKg, totalCo2Kg]);

  return (
    <>
      <PageHeader
        title="Impact Analytics & Benchmark"
        description="Track simulated meals served, kilograms diverted, and reproducible dispatch algorithm performance."
        action={
          <Badge variant="secondary">
            All metrics &amp; simulations are demo data
          </Badge>
        }
      />

      <section
        aria-label="Simulated impact KPIs"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        <MetricTile
          label="Meals served"
          value={totalMeals.toLocaleString()}
          deltaLabel={
            completedImpactBonus.meals > 0
              ? `+${completedImpactBonus.meals} live session`
              : "Baseline demo"
          }
          deltaDirection={completedImpactBonus.meals > 0 ? "up" : "neutral"}
          context="Updated on delivery OTP"
          icon={Utensils}
        />
        <MetricTile
          label="Food saved"
          value={`${Math.round(totalKg).toLocaleString()} kg`}
          context="Diverted from landfill"
          icon={PackagePlus}
        />
        <MetricTile
          label="Completed pickups"
          value={String(completedPickupsCount)}
          context="Verified handoffs (demo)"
          icon={Truck}
        />
        <MetricTile
          label="Est. CO₂e avoided"
          value={`${(totalCo2Kg / 1000).toFixed(2)} t`}
          context="2.5 kg CO₂e / kg food"
          icon={Leaf}
        />
        <MetricTile
          label="Donor venues"
          value={String(new Set(listings.map((l) => l.donorName)).size)}
          context="Active in demo state"
          icon={CheckCircle2}
        />
        <MetricTile
          label="Verified NGOs"
          value={String(
            ngos.filter((n) => n.verificationStatus === "verified").length
          )}
          context="Approved community kitchens"
          icon={Building2}
        />
      </section>

      <section aria-label="Time-series charts" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Simulated rescue volume trends
          </h2>
          <Tabs
            value={range}
            onValueChange={(v) => setRange(v as "7d" | "30d")}
          >
            <TabsList aria-label="Select chart timeframe">
              <TabsTrigger value="7d">7-Day View</TabsTrigger>
              <TabsTrigger value="30d">30-Day View (Demo)</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ImpactTrendChart data={series} />
          </div>
          <CategoryBreakdownCard
            categories={mockWinterImpactSummary.categoryBreakdown}
          />
        </div>
      </section>

      <AlgorithmComparisonCard simulation={simulation} />
    </>
  );
}
