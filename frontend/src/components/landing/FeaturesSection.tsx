import {
  ArrowLeftRight,
  Bot,
  Clock,
  KeyRound,
  Sparkles,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CAPABILITIES = [
  {
    title: "AI food extraction",
    description:
      "Structures menu items, portion counts, allergens, and holding temperatures from fast kitchen entries.",
    icon: Bot,
    badge: null,
  },
  {
    title: "Safe-window monitoring",
    description:
      "Tracks live countdowns calibrated to food type and temperature so batches never dispatch past expiry.",
    icon: Clock,
    badge: { label: "Expiry guard", variant: "warning" as const },
  },
  {
    title: "NGO matching",
    description:
      "Scores eligible verified NGOs across distance, travel time, meal capacity, and dietary fit.",
    icon: Sparkles,
    badge: null,
  },
  {
    title: "Automatic escalation",
    description:
      "Locks unanswered offers after timeout and re-routes to the next ranked kitchen in under a second.",
    icon: ArrowLeftRight,
    badge: { label: "Zero stall", variant: "primary" as const },
  },
  {
    title: "Volunteer dispatch",
    description:
      "Matches accepted donations with nearby volunteers carrying thermal equipment and clear loading notes.",
    icon: Truck,
    badge: null,
  },
  {
    title: "Dual OTP verification",
    description:
      "Requires independent donor pickup and NGO delivery codes to record complete custody transfer.",
    icon: KeyRound,
    badge: { label: "Two checkpoints", variant: "success" as const },
  },
];

export function FeaturesSection() {
  return (
    <section
      id="capabilities"
      aria-labelledby="capabilities-heading"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
    >
      <div className="max-w-2xl space-y-2">
        <h2
          id="capabilities-heading"
          className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl"
        >
          Built for high-stakes food logistics
        </h2>
        <p className="text-base text-muted-foreground">
          Six operational capabilities working together to rescue surplus food
          safely before safe-use deadlines pass.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {CAPABILITIES.map((capability) => {
          const Icon = capability.icon;
          return (
            <Card key={capability.title}>
              <CardHeader className="gap-3 pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-tint text-forest">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {capability.badge ? (
                    <Badge variant={capability.badge.variant}>
                      {capability.badge.label}
                    </Badge>
                  ) : null}
                </div>
                <CardTitle className="font-display text-xl font-medium">
                  {capability.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {capability.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
