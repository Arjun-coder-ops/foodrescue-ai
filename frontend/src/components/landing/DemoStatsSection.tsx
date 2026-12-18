import { Badge } from "@/components/ui/badge";
import { mockImpactMetrics } from "@/data";

export function DemoStatsSection() {
  return (
    <section
      aria-label="Demo platform metrics"
      className="border-y border-border bg-card"
    >
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-charcoal">
            Winter rescue simulation overview
          </p>
          <Badge variant="secondary">Demo data — hackathon preview</Badge>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {mockImpactMetrics.map((metric) => (
            <div
              key={metric.id}
              className="space-y-1.5 border-t border-border pt-4 sm:border-t-0 sm:border-l sm:pl-6 sm:pt-0 first:border-l-0 first:pl-0"
            >
              <div className="font-display text-3xl font-medium tracking-tight text-forest tabular-nums">
                {metric.value}
              </div>
              <div className="text-sm font-medium text-charcoal">
                {metric.label}
              </div>
              <p className="text-xs text-muted-foreground">{metric.context}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
