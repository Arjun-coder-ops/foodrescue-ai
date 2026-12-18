import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  FastForward,
  Hourglass,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { EscalationWorkflowState } from "@/types";
import { cn } from "@/lib/utils";

export interface EscalationWorkflowPanelProps {
  readonly workflow: EscalationWorkflowState;
  readonly onSimulateTimeout: (listingId: string) => void;
  readonly onAcceptActiveOffer?: () => void;
}

const STATUS_BADGE: Record<
  EscalationWorkflowState["status"],
  { label: string; variant: "primary" | "warning" | "success" | "destructive" | "secondary" }
> = {
  awaiting_ngo_response: { label: "Offer SLA active", variant: "primary" },
  escalated: { label: "Escalated to backup NGO", variant: "warning" },
  accepted: { label: "Accepted", variant: "success" },
  exhausted: { label: "No backup left", variant: "destructive" },
  expired: { label: "Expired", variant: "destructive" },
};

/**
 * Interactive automatic escalation monitor and timeline simulator.
 * Represents frontend state transitions only (not live AWS Step Functions).
 */
export function EscalationWorkflowPanel({
  workflow,
  onSimulateTimeout,
  onAcceptActiveOffer,
}: EscalationWorkflowPanelProps) {
  const [elapsedInView, setElapsedInView] = useState(0);

  useEffect(() => {
    if (
      workflow.status !== "awaiting_ngo_response" &&
      workflow.status !== "escalated"
    ) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setElapsedInView((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [workflow.status, workflow.currentRankIndex]);

  const effectiveRemaining = Math.max(
    0,
    workflow.remainingOfferSeconds - elapsedInView
  );
  const mins = String(Math.floor(effectiveRemaining / 60)).padStart(2, "0");
  const secs = String(effectiveRemaining % 60).padStart(2, "0");

  const meta = STATUS_BADGE[workflow.status];
  const isWaiting =
    workflow.status === "awaiting_ngo_response" ||
    workflow.status === "escalated";

  return (
    <Card>
      <CardHeader className="gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowLeftRight
                className="h-4 w-4 text-forest"
                aria-hidden="true"
              />
              <span>Automatic Offer Escalation Monitor</span>
            </CardTitle>
            <CardDescription>
              Deterministic frontend workflow simulation (replaces waiting 8
              minutes for SLA demo).
            </CardDescription>
          </div>

          <Badge variant={meta.variant}>{meta.label}</Badge>
        </div>

        <div className="grid gap-3 pt-1 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="text-xs text-muted-foreground">Current receiver</div>
            <div className="mt-1 text-sm font-semibold text-charcoal">
              {workflow.currentNgoName ?? "None active"}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="text-xs text-muted-foreground">Offer SLA timer</div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-semibold text-charcoal tabular-nums">
              <Hourglass className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
              <span>{isWaiting ? `${mins}:${secs} remaining` : "Closed"}</span>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="text-xs text-muted-foreground">Next eligible NGO</div>
            <div className="mt-1 text-xs leading-relaxed text-charcoal">
              {workflow.nextCandidateReason}
            </div>
          </div>
        </div>

        {isWaiting ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setElapsedInView(0);
                onSimulateTimeout(workflow.listingId);
              }}
            >
              <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulate NGO timeout &amp; escalate</span>
            </Button>

            {onAcceptActiveOffer ? (
              <Button
                type="button"
                size="sm"
                onClick={onAcceptActiveOffer}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simulate current NGO accept</span>
              </Button>
            ) : null}
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="pt-5">
        <ol className="space-y-3">
          {workflow.events.map((event, idx) => {
            const isTimeout = event.eventType === "timeout_expired";
            const isEscalated = event.eventType === "offer_escalated";
            const isAccepted = event.eventType === "offer_accepted";
            return (
              <motion.li
                key={event.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.03 }}
                className={cn(
                  "flex flex-col gap-1 rounded-lg border p-3.5 sm:flex-row sm:items-start sm:justify-between",
                  isTimeout && "border-warning/30 bg-warning-foreground/75",
                  isEscalated && "border-forest/30 bg-sage-tint/45",
                  isAccepted && "border-emerald/35 bg-emerald-tint/50",
                  !isTimeout &&
                    !isEscalated &&
                    !isAccepted &&
                    "border-border bg-ivory/40"
                )}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-charcoal">
                    {isAccepted ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-emerald"
                        aria-hidden="true"
                      />
                    ) : isEscalated ? (
                      <ArrowLeftRight
                        className="h-3.5 w-3.5 text-forest"
                        aria-hidden="true"
                      />
                    ) : isTimeout ? (
                      <Hourglass
                        className="h-3.5 w-3.5 text-warning"
                        aria-hidden="true"
                      />
                    ) : (
                      <Sparkles
                        className="h-3.5 w-3.5 text-forest"
                        aria-hidden="true"
                      />
                    )}
                    <span>{event.title}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {event.detail}
                  </p>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {event.timestampLabel}
                </span>
              </motion.li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
