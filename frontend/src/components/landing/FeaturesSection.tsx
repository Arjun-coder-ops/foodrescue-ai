import { motion } from "framer-motion";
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
    title: "AI-powered food intake",
    description:
      "Turn quick kitchen notes into structured food details, portion counts, dietary flags, and safe-use windows.",
    icon: Bot,
    badge: null,
  },
  {
    title: "Best-fit NGO matching",
    description:
      "Rank verified community kitchens by travel distance, available capacity, and food compatibility.",
    icon: Sparkles,
    badge: { label: "Core intelligence", variant: "primary" as const },
  },
  {
    title: "Automatic offer escalation",
    description:
      "If an NGO does not respond, move the offer to the next eligible receiver while the safe window remains open.",
    icon: BellRing,
    badge: { label: "Time-critical", variant: "warning" as const },
  },
  {
    title: "Volunteer dispatch",
    description:
      "Connect accepted donations to local volunteers with clear pickup points and delivery instructions.",
    icon: UserCheck,
    badge: null,
  },
  {
    title: "Dual OTP verification",
    description:
      "Confirm collection at the donor and delivery at the receiving NGO with separate checkpoints.",
    icon: KeyRound,
    badge: { label: "Two checkpoints", variant: "success" as const },
  },
  {
    title: "Rescue audit trail",
    description:
      "Follow each donation from listing and matching through pickup, delivery, and impact reporting.",
    icon: Route,
    badge: null,
  },
];

export function FeaturesSection() {
  return (
    <section
      id="capabilities"
      className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 lg:px-8 lg:py-28"
    >
      <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-16">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="lg:sticky lg:top-28 lg:h-fit"
        >
          <h2 className="max-w-md font-display text-4xl font-medium leading-[1.04] tracking-tight text-charcoal sm:text-5xl">
            Built around the moments that matter.
          </h2>
          <p className="mt-5 max-w-sm text-base leading-7 text-muted-foreground">
            Every capability serves one outcome: move safe surplus to the right
            people before time runs out.
          </p>
          <div className="mt-8 hidden h-px w-24 bg-forest/30 lg:block" />
          <p className="mt-4 hidden max-w-xs text-xs leading-6 text-muted-foreground lg:block">
            From the first food detail to the final verified handover, the
            workflow stays connected.
          </p>
        </motion.div>

        <div className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.18 }}
                transition={{
                  duration: 0.48,
                  delay: (index % 2) * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <Card className="group h-full min-h-56 overflow-hidden transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-forest/20 hover:[box-shadow:var(--shadow-m)]">
                  <CardHeader className="gap-4 pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage-tint text-forest transition-colors duration-300 group-hover:bg-forest group-hover:text-white">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      {feature.badge ? (
                        <Badge variant={feature.badge.variant}>
                          {feature.badge.label}
                        </Badge>
                      ) : (
                        <span className="font-mono text-[10px] text-muted-foreground/60">
                          0{index + 1}
                        </span>
                      )}
                    </div>
                    <CardTitle className="text-base">
                      {feature.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-6 text-muted-foreground">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
