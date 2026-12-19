import { ArrowRight, KeyRound, PackagePlus, Sparkles, Truck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "List Surplus Food",
    description: "Donors share available food and its safe-use deadline.",
    icon: PackagePlus,
  },
  {
    number: "02",
    title: "Find the Right NGO",
    description:
      "AI ranks suitable NGOs using distance, capacity and food compatibility.",
    icon: Sparkles,
  },
  {
    number: "03",
    title: "Volunteer Pickup",
    description: "A verified volunteer collects the accepted donation.",
    icon: Truck,
  },
  {
    number: "04",
    title: "Verify Both Handovers",
    description:
      "OTP confirmation records collection from the donor and delivery to the NGO.",
    icon: KeyRound,
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
    >
      <div className="max-w-2xl space-y-2">
        <h2 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
          How FoodRescue AI works
        </h2>
        <p className="text-base text-muted-foreground">
          This is the intended rescue flow. Matching, dispatch, and verified
          handovers are not enabled until the secured records service is connected.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {WORKFLOW_STEPS.map((item, idx) => {
          const Icon = item.icon;
          const hasNext = idx < WORKFLOW_STEPS.length - 1;
          return (
            <div key={item.number} className="relative flex flex-col">
              <Card className="flex flex-1 flex-col">
                <CardHeader className="gap-3 pb-2">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-tint text-forest">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-forest">
                      {item.number}
                    </span>
                  </div>
                  <CardTitle className="text-base">
                    {item.number} — {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
              {hasNext ? (
                <div
                  className="pointer-events-none absolute -right-3.5 top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-border bg-ivory p-1 text-forest lg:block"
                  aria-hidden="true"
                >
                  <ArrowRight className="h-3 w-3" />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
