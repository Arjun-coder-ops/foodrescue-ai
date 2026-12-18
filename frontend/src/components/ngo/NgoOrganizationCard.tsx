import { Flame, MapPin, Snowflake } from "lucide-react";
import { StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { NgoOrganization } from "@/types";

interface NgoOrganizationCardProps {
  ngo: NgoOrganization;
}

/** Reusable profile card for verified NGOs and winter community kitchens. */
export function NgoOrganizationCard({ ngo }: NgoOrganizationCardProps) {
  const occupancyPercent = Math.min(
    100,
    Math.round((ngo.currentDemandMeals / ngo.dailyMealCapacity) * 100)
  );

  return (
    <Card>
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge kind="verification" status={ngo.verificationStatus} />
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ngo.district}</span>
          </span>
        </div>
        <CardTitle>{ngo.name}</CardTitle>
        <CardDescription>Coordinator: {ngo.coordinatorName}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Tonight&apos;s meal demand</span>
            <span className="font-medium text-foreground tabular-nums">
              {ngo.currentDemandMeals} / {ngo.dailyMealCapacity} meals
            </span>
          </div>
          <Progress value={occupancyPercent} />
        </div>

        <div className="flex flex-wrap gap-2">
          {ngo.coldStorageAvailable ? (
            <Badge variant="secondary">
              <Snowflake className="h-3 w-3 text-emerald" aria-hidden="true" />
              <span>Cold storage</span>
            </Badge>
          ) : null}
          {ngo.hotHoldingAvailable ? (
            <Badge variant="secondary">
              <Flame className="h-3 w-3 text-forest" aria-hidden="true" />
              <span>Hot holding</span>
            </Badge>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
