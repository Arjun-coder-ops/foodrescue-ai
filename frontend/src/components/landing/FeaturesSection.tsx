import {
  ArrowLeftRight,
  BarChart3,
  Bot,
  Clock,
  KeyRound,
  Mic,
  Sparkles,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CAPABILITIES = [
  {
    title: "Voice-to-listing",
    description:
      "Record or upload a kitchen voice note and generate a structured surplus batch in seconds.",
    icon: Mic,
    badge: null,
  },
  {
    title: "AI food extraction",
    description:
      "Parses dishes, portion counts, allergens, and holding temperatures with donor confirmation.",
    icon: Bot,
    badge: null,
  },
  {
    title: "Intelligent NGO matching",
    description:
      "Scores eligible verified NGOs across distance, travel time, capacity, dietary fit, and SLA history.",
    icon: Sparkles,
    badge: null,
  },
  {
    title: "Safe-window monitoring",
    description:
      "Tracks live countdowns calibrated to food type and temperature to exclude unsafe late arrivals.",
    icon: Clock,
    badge: { label: "Expiry guard", variant: "warning" as const },
  },
  {
    title: "Automatic escalation",
    description:
      "Locks unanswered offers after timeout and cascades to the next ranked NGO automatically.",
    icon: ArrowLeftRight,
    badge: { label: "Zero stall", variant: "primary" as const },
  },
  {
    title: "Volunteer dispatch",
    description:
      "Assigns nearby volunteers carrying insulated carriers with clear loading bay instructions.",
    icon: Truck,
    badge: null,
  },
  {
    title: "Dual OTP verification",
    description:
      "Requires independent donor pickup and NGO delivery codes plus photo proof at final handoff.",
    icon: KeyRound,
    badge: { label: "Two checkpoints", variant: "success" as const },
  },
  {
    title: "Impact analytics",
    description:
      "Updates rescued meals, diverted kilograms, CO₂e estimates, and dispatch benchmarks.",
    icon: BarChart3,
    badge: null,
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
          Eight operational capabilities working together to rescue surplus food
          safely before safe-use deadlines pass.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
