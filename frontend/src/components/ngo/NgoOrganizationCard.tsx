import { CheckCircle2, MapPin, PauseCircle, Utensils } from "lucide-react";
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
  NGO_FOOD_TYPE_LABELS,
  type BackendPublicNgoProfile,
} from "@/types/ngo-api";

export interface NgoOrganizationCardProps {
  readonly ngo: BackendPublicNgoProfile;
}

/** Reusable verified NGO directory card backed by GET /api/v1/ngos/verified. */
export function NgoOrganizationCard({ ngo }: NgoOrganizationCardProps) {
  return (
    <Card>
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge kind="verification" status={ngo.verificationStatus} />
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {ngo.district}, {ngo.city}
            </span>
          </span>
        </div>
        <CardTitle>{ngo.organizationName}</CardTitle>
        <CardDescription>
          Contact: {ngo.contactPerson} · {ngo.state} {ngo.postalCode}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/45 px-3 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Utensils className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
            <span className="tabular-nums">
              Max capacity: {ngo.maxMealCapacity.toLocaleString()} meals
            </span>
          </span>
          {ngo.isCurrentlyAccepting ? (
            <Badge variant="success">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span>Accepting offers</span>
            </Badge>
          ) : (
            <Badge variant="outline">
              <PauseCircle className="h-3 w-3" aria-hidden="true" />
              <span>Paused</span>
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ngo.acceptedFoodTypes.map((ft) => (
            <Badge key={ft} variant="secondary">
              {NGO_FOOD_TYPE_LABELS[ft]}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
