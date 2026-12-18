import { Clock, MapPin, Thermometer, Utensils } from "lucide-react";
import { StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  FOOD_CATEGORY_LABELS,
  STORAGE_LABELS,
  formatMeals,
  formatTimeWindow,
  formatWeightKg,
} from "@/lib/formatters";
import type { FoodListing } from "@/types";

interface DonorListingCardProps {
  listing: FoodListing;
  action?: React.ReactNode;
}

/** Reusable surplus food batch card for donor and marketplace views. */
export function DonorListingCard({ listing, action }: DonorListingCardProps) {
  return (
    <Card className="flex flex-col justify-between">
      <CardHeader className="gap-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <StatusBadge kind="listing" status={listing.status} />
          <Badge variant="outline" className="tabular-nums">
            Urgency {listing.aiUrgencyScore}/100
          </Badge>
        </div>
        <div className="space-y-1">
          <CardTitle className="leading-snug">{listing.title}</CardTitle>
          <CardDescription>{listing.donorName}</CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 text-xs">
          <div className="flex items-center gap-1.5 text-foreground">
            <Utensils className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
            <span className="font-medium tabular-nums">
              {formatMeals(listing.estimatedMeals)}
            </span>
          </div>
          <div className="text-right font-medium text-muted-foreground tabular-nums">
            {formatWeightKg(listing.quantityKg)}
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Thermometer className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
            <span>{STORAGE_LABELS[listing.storage]}</span>
          </div>
          <div className="flex items-center justify-end gap-1.5 text-muted-foreground tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {formatTimeWindow(listing.pickupWindowStart, listing.pickupWindowEnd)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{listing.district}</span>
          </span>
          <Badge variant="secondary">{FOOD_CATEGORY_LABELS[listing.category]}</Badge>
        </div>

        {action ? <div className="pt-1">{action}</div> : null}
      </CardContent>
    </Card>
  );
}
