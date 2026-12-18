import { Navigation, Sparkles } from "lucide-react";
import { StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatMeals } from "@/lib/formatters";
import type { RescueOffer } from "@/types";

interface RescueOfferCardProps {
  offer: RescueOffer;
  action?: React.ReactNode;
}

/** Reusable AI-matched rescue offer card connecting a surplus batch to an NGO. */
export function RescueOfferCard({ offer, action }: RescueOfferCardProps) {
  return (
    <Card>
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge kind="offer" status={offer.status} />
          <Badge variant="primary" className="tabular-nums">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>{offer.aiMatchScore}% AI match</span>
          </Badge>
        </div>
        <CardTitle>{offer.listingTitle}</CardTitle>
        <CardDescription>
          {offer.donorName} to {offer.ngoName}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs">
          <span className="font-medium text-foreground tabular-nums">
            {formatMeals(offer.requestedMeals)}
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{offer.distanceKm.toFixed(1)} km route</span>
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {offer.matchFactors.map((factor) => (
            <Badge key={factor.label} variant="outline" className="text-xs">
              {factor.label}
            </Badge>
          ))}
        </div>

        {action ? <div>{action}</div> : null}
      </CardContent>
    </Card>
  );
}
