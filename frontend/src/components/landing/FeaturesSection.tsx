import {
  BellRing,
  Bot,
  KeyRound,
  Route,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES = [
  {
    title: "AI-powered food listing",
    description:
      "Extracts food categories, portion counts, allergens, and safe-use windows from quick kitchen entries.",
    icon: Bot,
    badge: null,
  },
  {
    title: "Intelligent NGO matching",
    description:
      "Ranks eligible community kitchens by travel distance, remaining meal capacity, and storage compatibility.",
    icon: Sparkles,
    badge: null,
  },
  {
    title: "Time-sensitive rescue alerts",
    description:
      "Flags perishable batches approaching expiry so dispatchers and kitchens act before food quality drops.",
    icon: BellRing,
    badge: { label: "Urgency alert", variant: "warning" as const },
  },
  {
    title: "Volunteer assignment",
    description:
      "Matches accepted donations with nearby volunteers and provides clear pickup bay and shelter instructions.",
    icon: UserCheck,
    badge: null,
  },
  {
    title: "Dual OTP verification",
    description:
      "Records donor-side collection confirmation and NGO-side delivery confirmation for every rescue.",
    icon: KeyRound,
    badge: { label: "Two checkpoints", variant: "success" as const },
  },
  {
    title: "End-to-end rescue tracking",
    description:
      "Follows each rescue from initial surplus listing and NGO acceptance through volunteer handover completion.",
    icon: Route,
    badge: null,
  },
];

export function FeaturesSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="max-w-2xl space-y-2">
        <h2 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
          Designed for time-critical food logistics
        </h2>
        <p className="text-base text-muted-foreground">
          These shared-operation capabilities are planned and require the secured
          AWS records service before they can be used.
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
