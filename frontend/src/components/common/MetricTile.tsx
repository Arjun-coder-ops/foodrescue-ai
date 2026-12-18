import type { ComponentType } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface MetricTileProps {
  label: string;
  value: string;
  context?: string;
  deltaLabel?: string;
  deltaDirection?: "up" | "down" | "neutral";
  icon?: ComponentType<{ className?: string }>;
  className?: string;
}

/** Reusable KPI card built on Atelier Card with tabular numerals and sentence-case labels. */
export function MetricTile({
  label,
  value,
  context,
  deltaLabel,
  deltaDirection = "neutral",
  icon: Icon,
  className,
}: MetricTileProps) {
  const DeltaIcon =
    deltaDirection === "up"
      ? ArrowUpRight
      : deltaDirection === "down"
        ? ArrowDownRight
        : Minus;

  const badgeVariant =
    deltaDirection === "up"
      ? "success"
      : deltaDirection === "down"
        ? "destructive"
        : "secondary";

  return (
    <Card className={cn("transition-shadow duration-base", className)}>
      <CardContent className="flex flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="text-xs font-medium text-muted-foreground">
            {label}
          </span>
          {Icon ? (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sage-tint text-forest">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          ) : null}
        </div>

        <div className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
          {value}
        </div>

        {(deltaLabel || context) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {deltaLabel ? (
              <Badge variant={badgeVariant} className="gap-1">
                <DeltaIcon className="h-3 w-3" aria-hidden="true" />
                <span>{deltaLabel}</span>
              </Badge>
            ) : null}
            {context ? (
              <span className="text-muted-foreground">{context}</span>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
