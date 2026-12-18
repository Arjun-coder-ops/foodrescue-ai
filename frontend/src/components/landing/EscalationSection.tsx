import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Hourglass,
  RotateCcw,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ESCALATION_TIMELINE, type EscalationEventStep } from "@/data";
import { cn } from "@/lib/utils";

const STEP_ICON = {
  neutral: Send,
  warning: Hourglass,
  primary: ArrowRight,
  success: CheckCircle2,
} satisfies Record<EscalationEventStep["tone"], typeof Send>;

const BADGE_VARIANT = {
  neutral: "secondary",
  warning: "warning",
  primary: "primary",
  success: "success",
} as const;

export function EscalationSection() {
  const [activeIndex, setActiveIndex] = useState(2);

  const handleAdvance = () => {
    setActiveIndex((prev) => (prev + 1) % ESCALATION_TIMELINE.length);
  };

  return (
    <section
      aria-labelledby="escalation-heading"
      className="border-y border-border bg-sage-tint/35"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2">
            <h2
              id="escalation-heading"
              className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl"
            >
              If an NGO misses the window, the system never stalls
            </h2>
            <p className="text-base text-muted-foreground">
              Unanswered offers automatically lock at timeout and cascade to the
              next highest-ranked eligible NGO before the safe-use deadline.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAdvance}
            className="w-fit shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Next escalation step</span>
          </Button>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {ESCALATION_TIMELINE.map((step, idx) => {
            const Icon = STEP_ICON[step.tone];
            const isHighlighted = idx <= activeIndex;
            const isCurrent = idx === activeIndex;

            return (
              <motion.div
                key={step.id}
                initial={{ opacity: 0.85, y: 4 }}
                animate={{
                  opacity: isHighlighted ? 1 : 0.65,
                  y: isCurrent ? -2 : 0,
                }}
                transition={{ duration: 0.22, ease: [0.19, 1, 0.22, 1] }}
              >
                <Card
                  className={cn(
                    "flex h-full flex-col justify-between",
                    isCurrent && "border-forest/45 [box-shadow:var(--shadow-m)]"
                  )}
                >
                  <div>
                    <CardHeader className="gap-3 pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-charcoal tabular-nums">
                          <Clock
                            className="h-3.5 w-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
                          {step.timestamp}
                        </span>
                        <Badge variant={BADGE_VARIANT[step.tone]}>
                          <Icon className="h-3 w-3" aria-hidden="true" />
                          <span>{step.statusTag}</span>
                        </Badge>
                      </div>
                      <CardTitle className="font-display text-xl font-medium">
                        {step.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                    </CardContent>
                  </div>
                  <CardFooter className="pt-0">
                    <Button
                      type="button"
                      size="sm"
                      variant={isCurrent ? "default" : "ghost"}
                      aria-pressed={isCurrent}
                      onClick={() => setActiveIndex(idx)}
                      className="w-full justify-between"
                    >
                      <span>{isCurrent ? "Active step" : "Inspect step"}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </CardFooter>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
