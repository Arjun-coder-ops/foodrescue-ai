import { ArrowRight, KeyRound, PackagePlus, Sparkles, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "List Food",
    description:
      "Donors log surplus portions, holding temperature, and safe-use deadline in under 30 seconds.",
    icon: PackagePlus,
  },
  {
    number: "02",
    title: "AI Match",
    description:
      "Our scoring engine ranks verified NGOs by distance, travel time, capacity, and food compatibility.",
    icon: Sparkles,
  },
  {
    number: "03",
    title: "Volunteer Pickup",
    description:
      "Nearby volunteers are dispatched with insulated carriers and Donor Pickup OTP #1.",
    icon: Truck,
  },
  {
    number: "04",
    title: "Verified Delivery",
    description:
      "Receiving NGOs confirm arrival with Delivery OTP #2, sealing the handover record.",
    icon: KeyRound,
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="border-y border-border bg-sage-tint/35 scroll-mt-20"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl space-y-2">
          <h2
            id="how-it-works-heading"
            className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl"
          >
            Four stages from surplus to served
          </h2>
          <p className="text-base text-muted-foreground">
            A structured coordination sequence designed to move perishable meals
            before quality or food safety windows expire.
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
                      <Badge variant="default" className="font-mono">
                        {item.number}
                      </Badge>
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-tint text-forest">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                    <CardTitle className="font-display text-xl font-medium">
                      {item.title}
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
      </div>
    </section>
  );
}
