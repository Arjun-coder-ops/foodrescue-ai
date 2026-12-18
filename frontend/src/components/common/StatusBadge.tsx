import type { ComponentType } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  Truck,
  XCircle,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import {
  LISTING_STATUS_LABELS,
  OFFER_STATUS_LABELS,
  PICKUP_STATUS_LABELS,
} from "@/lib/formatters";
import type {
  ListingStatus,
  OfferStatus,
  PickupStatus,
  VerificationStatus,
} from "@/types";

type StatusDomain =
  | { kind: "listing"; status: ListingStatus }
  | { kind: "offer"; status: OfferStatus }
  | { kind: "pickup"; status: PickupStatus }
  | { kind: "verification"; status: VerificationStatus };

interface StatusMeta {
  label: string;
  variant: NonNullable<BadgeProps["variant"]>;
  icon: ComponentType<{ className?: string }>;
}

function resolveStatusMeta(props: StatusDomain): StatusMeta {
  if (props.kind === "listing") {
    const map: Record<ListingStatus, StatusMeta> = {
      available: {
        label: LISTING_STATUS_LABELS.available,
        variant: "success",
        icon: CheckCircle2,
      },
      matched: {
        label: LISTING_STATUS_LABELS.matched,
        variant: "primary",
        icon: Sparkles,
      },
      pickup_scheduled: {
        label: LISTING_STATUS_LABELS.pickup_scheduled,
        variant: "warning",
        icon: Truck,
      },
      rescued: {
        label: LISTING_STATUS_LABELS.rescued,
        variant: "secondary",
        icon: ShieldCheck,
      },
      expired: {
        label: LISTING_STATUS_LABELS.expired,
        variant: "destructive",
        icon: XCircle,
      },
    };
    return map[props.status];
  }

  if (props.kind === "offer") {
    const map: Record<OfferStatus, StatusMeta> = {
      recommended: {
        label: OFFER_STATUS_LABELS.recommended,
        variant: "primary",
        icon: Sparkles,
      },
      pending: {
        label: OFFER_STATUS_LABELS.pending,
        variant: "warning",
        icon: Clock,
      },
      accepted: {
        label: OFFER_STATUS_LABELS.accepted,
        variant: "success",
        icon: CheckCircle2,
      },
      declined: {
        label: OFFER_STATUS_LABELS.declined,
        variant: "secondary",
        icon: XCircle,
      },
      expired: {
        label: OFFER_STATUS_LABELS.expired,
        variant: "destructive",
        icon: XCircle,
      },
    };
    return map[props.status];
  }

  if (props.kind === "pickup") {
    const map: Record<PickupStatus, StatusMeta> = {
      scheduled: {
        label: PICKUP_STATUS_LABELS.scheduled,
        variant: "secondary",
        icon: Clock,
      },
      driver_assigned: {
        label: PICKUP_STATUS_LABELS.driver_assigned,
        variant: "primary",
        icon: Truck,
      },
      en_route_donor: {
        label: PICKUP_STATUS_LABELS.en_route_donor,
        variant: "warning",
        icon: Truck,
      },
      loaded: {
        label: PICKUP_STATUS_LABELS.loaded,
        variant: "primary",
        icon: ShieldCheck,
      },
      in_transit_ngo: {
        label: PICKUP_STATUS_LABELS.in_transit_ngo,
        variant: "primary",
        icon: Truck,
      },
      delivered: {
        label: PICKUP_STATUS_LABELS.delivered,
        variant: "success",
        icon: CheckCircle2,
      },
      issue_reported: {
        label: PICKUP_STATUS_LABELS.issue_reported,
        variant: "destructive",
        icon: AlertTriangle,
      },
    };
    return map[props.status];
  }

  const map: Record<VerificationStatus, StatusMeta> = {
    verified: {
      label: "Verified NGO",
      variant: "success",
      icon: ShieldCheck,
    },
    pending_review: {
      label: "Pending verification",
      variant: "warning",
      icon: Clock,
    },
    suspended: {
      label: "Suspended",
      variant: "destructive",
      icon: XCircle,
    },
  };
  return map[props.status];
}

/** Semantic status pill pairing color with an icon and text label. */
export function StatusBadge(props: StatusDomain) {
  const { label, variant, icon: Icon } = resolveStatusMeta(props);
  return (
    <Badge variant={variant}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
