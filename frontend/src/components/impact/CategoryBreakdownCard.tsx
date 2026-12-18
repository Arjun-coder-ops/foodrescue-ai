import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatMeals, formatWeightKg } from "@/lib/formatters";
import type { CategoryRescueBreakdown } from "@/types";

interface CategoryBreakdownCardProps {
  categories: CategoryRescueBreakdown[];
}

/** Reusable food-category share breakdown for impact reporting. */
export function CategoryBreakdownCard({ categories }: CategoryBreakdownCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Rescued volume by food type</CardTitle>
        <CardDescription>
          Distribution across winter hot-hold meals, produce, dairy, and bakery.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {categories.map((entry) => (
          <div key={entry.category} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-medium text-foreground">{entry.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatWeightKg(entry.weightKg)} ({formatMeals(entry.meals)})
              </span>
            </div>
            <Progress value={entry.sharePercent} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
