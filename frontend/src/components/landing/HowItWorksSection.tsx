import { motion } from "framer-motion";
import {
  ArrowRight,
  KeyRound,
  PackagePlus,
  Sparkles,
  Truck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "List surplus food",
    description: "Share the food, quantity, location, and safe-use deadline.",
    icon: PackagePlus,
  },
  {
    number: "02",
    title: "Match and escalate",
    description:
      "Rank compatible NGOs and pass the offer onward if a receiver does not respond.",
    icon: Sparkles,
  },
  {
    number: "03",
    title: "Dispatch a volunteer",
    description: "Assign a local volunteer to collect the accepted donation.",
    icon: Truck,
  },
  {
    number: "04",
    title: "Verify the handover",
    description:
      "Confirm pickup and delivery with separate OTP checkpoints.",
    icon: KeyRound,
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-y border-border bg-white/55"
    >
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-4xl font-medium leading-[1.04] tracking-tight text-charcoal sm:text-5xl">
              One rescue. Four connected moves.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
              A coordinated route from surplus food to a verified community
              kitchen.
            </p>
          </div>
          <span className="hidden font-mono text-xs text-muted-foreground md:block">
            THE RESCUE FLOW / 01—04
          </span>
        </div>

        <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.number}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.5,
                  delay: idx * 0.07,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative"
              >
                <Card className="group flex h-full min-h-64 flex-col overflow-hidden border-border/80 bg-card transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-forest/25 hover:[box-shadow:var(--shadow-m)]">
                  <CardHeader className="flex-1 gap-5 pb-4">
                    <div className="flex items-center justify-between">
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-sage-tint text-forest transition-colors duration-300 group-hover:bg-forest group-hover:text-white">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {item.number}
                      </span>
                    </div>
                    <CardTitle className="max-w-[13rem] text-lg">
                      {item.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-6 text-muted-foreground">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
                {idx < WORKFLOW_STEPS.length - 1 ? (
                  <span
                    className="absolute -right-2.5 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-ivory text-forest lg:flex"
                    aria-hidden="true"
                  >
                    <ArrowRight className="h-3 w-3" />
                  </span>
                ) : null}
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
