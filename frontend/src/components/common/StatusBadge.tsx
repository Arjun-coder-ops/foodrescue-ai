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
import type { BackendListingStatus } from "@/types/donor";
import type {
  BackendNgoVerificationStatus,
  BackendOfferStatus,
  BackendRescueStatus,
} from "@/types/ngo-api";
import type {
  ListingStatus,
  OfferStatus,
  PickupStatus,
  VerificationStatus,
} from "@/types";

type StatusDomain =
  | { kind: "listing"; status: ListingStatus | BackendListingStatus }
  | { kind: "offer"; status: OfferStatus | BackendOfferStatus }
  | { kind: "pickup"; status: PickupStatus | BackendRescueStatus }
  | { kind: "verification"; status: VerificationStatus | BackendNgoVerificationStatus };

interface StatusMeta {
  label: string;
  variant: NonNullable<BadgeProps["variant"]>;
  icon: ComponentType<{ className?: string }>;
}

function resolveStatusMeta(props: StatusDomain): StatusMeta {
  if (props.kind === "listing") {
    const map: Record<ListingStatus | BackendListingStatus, StatusMeta> = {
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
      reserved: {
        label: "Reserved",
        variant: "warning",
        icon: Truck,
      },
      collected: {
        label: "Collected",
        variant: "secondary",
        icon: ShieldCheck,
      },
      cancelled: {
        label: "Cancelled",
        variant: "outline",
        icon: XCircle,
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
    const map: Record<OfferStatus | BackendOfferStatus, StatusMeta> = {
      recommended: {
        label: OFFER_STATUS_LABELS.recommended,
        variant: "primary",
        icon: Sparkles,
      },
      queued: {
        label: "Queued",
        variant: "secondary",
        icon: Clock,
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
      rejected: {
        label: "Rejected",
        variant: "secondary",
        icon: XCircle,
      },
      cancelled: {
        label: "Cancelled",
        variant: "outline",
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
    const map: Record<PickupStatus | BackendRescueStatus, StatusMeta> = {
      scheduled: {
        label: PICKUP_STATUS_LABELS.scheduled,
        variant: "secondary",
        icon: Clock,
      },
      assigned: {
        label: "Volunteer assigned",
        variant: "primary",
        icon: Truck,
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
      in_transit: {
        label: "In transit to NGO",
        variant: "warning",
        icon: Truck,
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
      cancelled: {
        label: "Cancelled",
        variant: "outline",
        icon: XCircle,
      },
      issue_reported: {
        label: PICKUP_STATUS_LABELS.issue_reported,
        variant: "destructive",
        icon: AlertTriangle,
      },
    };
    return map[props.status];
  }

  const map: Record<VerificationStatus | BackendNgoVerificationStatus, StatusMeta> = {
    verified: {
      label: "Verified NGO",
      variant: "success",
      icon: ShieldCheck,
    },
    pending: {
      label: "Pending verification",
      variant: "warning",
      icon: Clock,
    },
    pending_review: {
      label: "Pending verification",
      variant: "warning",
      icon: Clock,
    },
    rejected: {
      label: "Verification rejected",
      variant: "destructive",
      icon: XCircle,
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
