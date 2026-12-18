import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CitySimulationSummary } from "@/types";

export interface AlgorithmComparisonCardProps {
  readonly simulation: CitySimulationSummary;
}

/**
 * Reproducible deterministic city benchmark comparing three NGO dispatch algorithms
 * across 30 donors, 12 NGOs, and 100 simulated surplus food listings.
 */
export function AlgorithmComparisonCard({
  simulation,
}: AlgorithmComparisonCardProps) {
  const chartData = simulation.results.map((r) => ({
    name: r.shortLabel,
    matchRate: r.matchRatePercent,
    unmatched: r.unmatchedListings,
    medianMinutes: r.medianMatchMinutes,
  }));

  return (
    <Card>
      <CardHeader className="gap-2 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-lg">
              Matching Algorithm Comparison (Executed City Simulation)
            </CardTitle>
            <CardDescription>
              Reproducible benchmark across {simulation.donorCount} donors,{" "}
              {simulation.ngoCount} NGOs, and {simulation.listingCount}{" "}
              simulated listings.
            </CardDescription>
          </div>
          <Badge variant="secondary">{simulation.seedLabel}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 16, left: -8, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                domain={[0, 100]}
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
              <Bar
                dataKey="matchRate"
                name="Matched before expiry (%)"
                fill="var(--primary)"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="unmatched"
                name="Unmatched listings"
                fill="var(--warning)"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Algorithm Strategy</TableHead>
              <TableHead className="text-right">Matched Before Expiry</TableHead>
              <TableHead className="text-right">Median Match Time</TableHead>
              <TableHead className="text-right">Unmatched</TableHead>
              <TableHead className="text-right">Avg Safe Buffer</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {simulation.results.map((res) => (
              <TableRow key={res.strategyId}>
                <TableCell>
                  <div className="font-semibold text-foreground">
                    {res.label}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {res.description}
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono font-semibold text-forest tabular-nums">
                  {res.matchedBeforeExpiry} / {res.totalListings} (
                  {res.matchRatePercent}%)
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {res.medianMatchMinutes} min
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {res.unmatchedListings}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {res.avgSafeBufferMinutes} min
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
