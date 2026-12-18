import { Badge } from "@/components/ui/badge";
import { mockImpactMetrics } from "@/data";

export function ImpactStrip() {
  return (
    <section
      aria-label="Illustrative platform metrics"
      className="border-y border-border bg-card"
    >
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-charcoal">
            Winter rescue simulation overview
          </p>
          <Badge variant="secondary">
            Hackathon demo preview — illustrative data
          </Badge>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {mockImpactMetrics.map((metric, idx) => (
            <div
              key={metric.id}
              className={
                idx === 0
                  ? "space-y-1.5"
                  : "space-y-1.5 border-t border-border pt-4 sm:border-t-0 sm:border-l sm:pl-6 sm:pt-0"
              }
            >
              <div className="font-display text-3xl font-medium tracking-tight text-forest tabular-nums sm:text-[2rem]">
                {metric.value}
              </div>
              <div className="text-sm font-medium text-charcoal">
                {metric.label}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {metric.context}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
