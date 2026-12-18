import type { FoodCategory } from "./food-listing";

/** Single KPI summary metric for executive and impact views. */
export interface ImpactMetric {
  id: string;
  label: string;
  value: string;
  unit?: string;
  deltaLabel?: string;
  deltaDirection?: "up" | "down" | "neutral";
  context: string;
}

/** Daily time-series point for Recharts area and bar visualizations. */
export interface DailyImpactPoint {
  dateLabel: string;
  mealsRescued: number;
  foodWeightKg: number;
  co2PreventedKg: number;
}

/** Share of winter rescued volume broken down by food category. */
export interface CategoryRescueBreakdown {
  category: FoodCategory;
  label: string;
  weightKg: number;
  meals: number;
  sharePercent: number;
}

/** Aggregated winter season impact payload. */
export interface WinterImpactSummary {
  seasonLabel: string;
  totalMealsRescued: number;
  totalWeightKg: number;
  co2PreventedKg: number;
  activeNgosServed: number;
  onTimeColdChainRate: number;
  dailySeries: DailyImpactPoint[];
  categoryBreakdown: CategoryRescueBreakdown[];
}
