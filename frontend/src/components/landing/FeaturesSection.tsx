import {
  BarChart3,
  BellRing,
  KeyRound,
  Route,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES = [
  {
    title: "Intelligent NGO matching",
    description:
      "Ranks verified community kitchens by travel distance, meal capacity, dietary alignment, and thermal holding readiness.",
    icon: Sparkles,
    badge: null,
  },
  {
    title: "Time-sensitive rescue alerts",
    description:
      "Highlights perishable batches approaching expiry so dispatchers and nearby kitchens act before food quality drops.",
    icon: BellRing,
    badge: { label: "Urgency priority", variant: "warning" as const },
  },
  {
    title: "Volunteer assignment",
    description:
      "Assigns nearby volunteers or thermal fleet drivers to accepted offers with exact loading bay and shelter details.",
    icon: UserCheck,
    badge: null,
  },
  {
    title: "Dual OTP verification",
    description:
      "Requires a donor pickup code and an NGO receipt code so every meal transfer is verified on both ends.",
    icon: KeyRound,
    badge: { label: "Chain of custody", variant: "success" as const },
  },
  {
    title: "Rescue status tracking",
    description:
      "Follows each batch from listing and match confirmation through pickup, cold-chain transit, and kitchen delivery.",
    icon: Route,
    badge: null,
  },
  {
    title: "Impact analytics",
    description:
      "Aggregates rescued meal counts, diverted kilogram weight, and estimated CO₂e savings from completed rescues.",
    icon: BarChart3,
    badge: null,
  },
];

export function FeaturesSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="max-w-2xl space-y-2">
        <h2 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
          Operational clarity from kitchen to shelter
        </h2>
        <p className="text-base text-muted-foreground">
          Core capabilities designed to eliminate coordination delays during peak
          winter meal demand.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <Card key={feature.title}>
              <CardHeader className="gap-3 pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-tint text-forest">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {feature.badge ? (
                    <Badge variant={feature.badge.variant}>
                      {feature.badge.label}
                    </Badge>
                  ) : null}
                </div>
                <CardTitle className="text-base">{feature.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
