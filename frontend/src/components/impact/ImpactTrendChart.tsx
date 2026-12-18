import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DailyImpactPoint } from "@/types";

interface ImpactTrendChartProps {
  data: DailyImpactPoint[];
  title?: string;
  description?: string;
}

/** Reusable Recharts area visualization styled with FoodRescue AI forest & sage tokens. */
export function ImpactTrendChart({
  data,
  title = "Daily meals rescued",
  description = "7-day winter surplus meals diverted to verified community kitchens.",
}: ImpactTrendChartProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 12, right: 12, left: -12, bottom: 0 }}
            >
              <defs>
                <linearGradient id="foodrescueMealsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <XAxis
                dataKey="dateLabel"
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--popover)",
                  borderColor: "var(--border)",
                  borderRadius: "0.75rem",
                  boxShadow: "var(--shadow-m)",
                  color: "var(--popover-foreground)",
                  fontSize: "0.75rem",
                }}
              />
              <Area
                type="monotone"
                dataKey="mealsRescued"
                name="Meals rescued"
                stroke="var(--primary)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#foodrescueMealsFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
