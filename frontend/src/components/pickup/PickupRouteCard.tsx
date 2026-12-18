import { CheckCircle2, Circle, Clock, Thermometer, Truck } from "lucide-react";
import { StatusBadge } from "@/components/common";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatMeals, formatTimeWindow } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Pickup } from "@/types";

interface PickupRouteCardProps {
  pickup: Pickup;
}

/** Reusable cold-chain pickup dispatch card with route checkpoints. */
export function PickupRouteCard({ pickup }: PickupRouteCardProps) {
  return (
    <Card>
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge kind="pickup" status={pickup.status} />
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {pickup.etaMinutes > 0 ? `ETA ${pickup.etaMinutes} min` : "Completed"}
            </span>
          </span>
        </div>
        <CardTitle>{pickup.listingTitle}</CardTitle>
        <CardDescription>
          {pickup.donorName} to {pickup.ngoName}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 text-xs">
          <div className="flex items-center gap-1.5 text-foreground">
            <Truck className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
            <span className="truncate">{pickup.courierName}</span>
          </div>
          <div className="flex items-center justify-end gap-1.5 text-foreground tabular-nums">
            <Thermometer className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
            <span>{pickup.recordedTempCelsius.toFixed(1)}°C</span>
          </div>
          <div className="text-muted-foreground tabular-nums">
            {formatMeals(pickup.estimatedMeals)}
          </div>
          <div className="text-right text-muted-foreground tabular-nums">
            {formatTimeWindow(pickup.scheduledWindowStart, pickup.scheduledWindowEnd)}
          </div>
        </div>

        <ol className="space-y-2">
          {pickup.checkpoints.map((checkpoint) => (
            <li
              key={checkpoint.id}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span
                className={cn(
                  "flex items-center gap-2",
                  checkpoint.completed
                    ? "font-medium text-foreground"
                    : "text-muted-foreground"
                )}
              >
                {checkpoint.completed ? (
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-emerald"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60"
                    aria-hidden="true"
                  />
                )}
                <span>{checkpoint.label}</span>
              </span>
              <span className="font-mono text-muted-foreground tabular-nums">
                {checkpoint.timestamp ?? "Pending"}
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
