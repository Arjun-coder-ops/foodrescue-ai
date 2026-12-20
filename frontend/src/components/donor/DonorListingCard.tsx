import { Clock, Image as ImageIcon, MapPin, Utensils } from "lucide-react";
import { StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatTimeWindow } from "@/lib/formatters";
import {
  BACKEND_FOOD_CATEGORY_LABELS,
  BACKEND_FOOD_TYPE_LABELS,
  BACKEND_QUANTITY_UNIT_LABELS,
  type BackendFoodListing,
} from "@/types/donor";

export interface DonorListingCardProps {
  listing: BackendFoodListing;
  action?: React.ReactNode;
}

/** Reusable surplus food batch card backed by GET /api/v1/listings/mine data. */
export function DonorListingCard({ listing, action }: DonorListingCardProps) {
  return (
    <Card className="flex flex-col justify-between">
      <CardHeader className="gap-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <StatusBadge kind="listing" status={listing.status} />
          <Badge variant="outline" className="tabular-nums">
            <ImageIcon className="h-3 w-3" aria-hidden="true" />
            <span>
              {listing.images.length}{" "}
              {listing.images.length === 1 ? "photo" : "photos"}
            </span>
          </Badge>
        </div>
        <div className="space-y-1">
          <CardTitle className="leading-snug">{listing.foodName}</CardTitle>
          <CardDescription className="line-clamp-2">
            {listing.description ?? listing.pickupAddress}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 text-xs">
          <div className="flex items-center gap-1.5 text-foreground">
            <Utensils className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
            <span className="font-medium tabular-nums">
              {listing.quantity}{" "}
              {BACKEND_QUANTITY_UNIT_LABELS[listing.quantityUnit]}
            </span>
          </div>
          <div className="text-right font-medium text-muted-foreground">
            {BACKEND_FOOD_TYPE_LABELS[listing.foodType]}
          </div>
          <div className="col-span-2 flex items-center gap-1.5 text-muted-foreground tabular-nums">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Window {formatTimeWindow(listing.preparedAt, listing.safeUntil)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{listing.pickupAddress}</span>
          </span>
          <Badge variant="secondary">
            {BACKEND_FOOD_CATEGORY_LABELS[listing.category]}
          </Badge>
        </div>

        {action ? <div className="pt-1">{action}</div> : null}
      </CardContent>
    </Card>
  );
}
