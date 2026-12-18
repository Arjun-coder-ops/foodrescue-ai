import type { ImpactMetric, WinterImpactSummary } from "@/types";

export const mockImpactMetrics: ImpactMetric[] = [
  {
    id: "imp-meals",
    label: "Winter meals rescued",
    value: "4,820",
    deltaLabel: "+18% vs prior week",
    deltaDirection: "up",
    context: "Across 19 verified shelters & kitchens",
  },
  {
    id: "imp-weight",
    label: "Surplus food diverted",
    value: "1,845 kg",
    deltaLabel: "+240 kg this week",
    deltaDirection: "up",
    context: "Prepared meals, produce & bakery",
  },
  {
    id: "imp-co2",
    label: "CO₂e emissions prevented",
    value: "4.61 t",
    deltaLabel: "2.5 kg CO₂e / kg food",
    deltaDirection: "neutral",
    context: "Estimated landfill diversion factor",
  },
  {
    id: "imp-coldchain",
    label: "Thermal SLA compliance",
    value: "98.4%",
    deltaLabel: "All winter routes",
    deltaDirection: "up",
    context: "Verified hot-hold & chilled handoffs",
  },
];

export const mockWinterImpactSummary: WinterImpactSummary = {
  seasonLabel: "December Winter Drive",
  totalMealsRescued: 4820,
  totalWeightKg: 1845,
  co2PreventedKg: 4612,
  activeNgosServed: 19,
  onTimeColdChainRate: 98.4,
  dailySeries: [
    { dateLabel: "Dec 12", mealsRescued: 520, foodWeightKg: 198, co2PreventedKg: 495 },
    { dateLabel: "Dec 13", mealsRescued: 610, foodWeightKg: 232, co2PreventedKg: 580 },
    { dateLabel: "Dec 14", mealsRescued: 585, foodWeightKg: 224, co2PreventedKg: 560 },
    { dateLabel: "Dec 15", mealsRescued: 740, foodWeightKg: 281, co2PreventedKg: 702 },
    { dateLabel: "Dec 16", mealsRescued: 695, foodWeightKg: 266, co2PreventedKg: 665 },
    { dateLabel: "Dec 17", mealsRescued: 810, foodWeightKg: 312, co2PreventedKg: 780 },
    { dateLabel: "Dec 18", mealsRescued: 860, foodWeightKg: 332, co2PreventedKg: 830 },
  ],
  categoryBreakdown: [
    {
      category: "prepared_hot_meals",
      label: "Prepared hot meals",
      weightKg: 845,
      meals: 2280,
      sharePercent: 46,
    },
    {
      category: "fresh_produce",
      label: "Fresh produce",
      weightKg: 405,
      meals: 1020,
      sharePercent: 22,
    },
    {
      category: "dairy_chilled",
      label: "Chilled dairy & proteins",
      weightKg: 315,
      meals: 810,
      sharePercent: 17,
    },
    {
      category: "bakery_pastry",
      label: "Bakery & bread",
      weightKg: 280,
      meals: 710,
      sharePercent: 15,
    },
  ],
};
