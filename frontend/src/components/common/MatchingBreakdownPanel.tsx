import { AlertCircle, CheckCircle2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { MatchingCandidateResult } from "@/types";
import { cn } from "@/lib/utils";

export interface MatchingBreakdownPanelProps {
  readonly candidates: MatchingCandidateResult[];
  readonly safetyBufferMinutes?: number;
}

/**
 * Transparent 6-factor NGO matching explanation with explicit exclusion reasons
 * when arrival time exceeds remaining safe-use window or dietary/storage rules fail.
 */
export function MatchingBreakdownPanel({
  candidates,
  safetyBufferMinutes = 25,
}: MatchingBreakdownPanelProps) {
  const eligible = candidates.filter((c) => c.eligible);
  const excluded = candidates.filter((c) => !c.eligible);

  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-forest" aria-hidden="true" />
              <span>AI Matching Explanation (Deterministic Scoring Model)</span>
            </CardTitle>
            <CardDescription>
              Evaluates 6 weighted factors and excludes NGOs whose arrival
              exceeds the remaining safe window minus {safetyBufferMinutes}-min
              safety buffer.
            </CardDescription>
          </div>
          <Badge variant="secondary">
            {eligible.length} eligible, {excluded.length} excluded
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {eligible.length > 0 ? (
          <div className="space-y-4">
            {eligible.map((candidate) => (
              <div
                key={candidate.ngoId}
                className={cn(
                  "space-y-3 rounded-lg border p-4",
                  candidate.rank === 1
                    ? "border-forest/35 bg-sage-tint/35"
                    : "border-border bg-card"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={candidate.rank === 1 ? "primary" : "outline"}>
                      Rank #{candidate.rank}
                    </Badge>
                    <span className="text-sm font-semibold text-charcoal">
                      {candidate.ngoName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {candidate.district}
                    </span>
                  </div>
                  <Badge variant="success" className="font-mono tabular-nums">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    <span>Score {candidate.overallScore.toFixed(1)}/100</span>
                  </Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {candidate.factors.map((factor) => (
                    <div key={factor.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-charcoal">
                          {factor.label}
                        </span>
                        <span className="font-mono text-[11px] text-forest tabular-nums">
                          {factor.score}%
                        </span>
                      </div>
                      <Progress value={factor.score} />
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{factor.detail}</span>
                        <span>{factor.weightPercent}% wt</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {excluded.length > 0 ? (
          <div className="space-y-2.5 border-t border-border pt-4">
            <div className="text-xs font-semibold text-charcoal">
              Excluded candidates (safety &amp; policy filters)
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {excluded.map((candidate) => (
                <div
                  key={candidate.ngoId}
                  className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <div className="font-semibold text-charcoal">
                      {candidate.ngoName} ({candidate.district})
                    </div>
                    <p className="text-muted-foreground">
                      {candidate.exclusionReason}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
