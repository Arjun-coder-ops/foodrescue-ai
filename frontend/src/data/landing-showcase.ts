export type RescueStageId = "match" | "escalation" | "dispatch" | "otp";

export type NgoOfferState =
  | "pending"
  | "timed_out"
  | "escalated_offer"
  | "accepted"
  | "standby";

export interface MatchingCriterion {
  id:
    | "distance"
    | "travel_time"
    | "capacity"
    | "compatibility"
    | "acceptance_history"
    | "safe_window";
  label: string;
  weightLabel: string;
  valueLabel: string;
  score: number;
}

export interface ShowcaseNgoCandidate {
  id: string;
  rank: number;
  name: string;
  neighborhood: string;
  distanceKm: string;
  travelMinutes: string;
  capacityPortions: number;
  overallScore: number;
  rationale: string;
  criteria: MatchingCriterion[];
  stateByStage: Record<RescueStageId, NgoOfferState>;
}

export interface RescueStageConfig {
  id: RescueStageId;
  stepLabel: string;
  summary: string;
  escalationBanner: {
    variant: "info" | "warning" | "success";
    title: string;
    detail: string;
  };
  volunteer: {
    name: string;
    initials: string;
    vehicle: string;
    statusLabel: string;
    statusTone: "secondary" | "warning" | "success";
    etaText: string;
    progressPercent: number;
  };
  donorOtp: {
    code: string;
    statusLabel: string;
    verified: boolean;
  };
  ngoOtp: {
    code: string;
    statusLabel: string;
    verified: boolean;
  };
  countdownOffsetSeconds: number;
}

export interface EscalationEventStep {
  id: string;
  timestamp: string;
  statusTag: string;
  tone: "neutral" | "warning" | "primary" | "success";
  title: string;
  description: string;
}

export const VADODARA_BATCH_DEMO = {
  batchCode: "Batch #FR-2048",
  donorName: "Royal Orchid Banquet Caterers",
  donorLocation: "Alkapuri, Vadodara",
  foodSummary: "Steamed rice, dal makhani, mixed vegetable trays",
  portions: 140,
  weightKg: 48.5,
  holdingSpec: "65°C hot-hold",
  dietaryTag: "Vegetarian",
  packaging: "6 sealed stainless gastro pans",
  initialSafeWindowSeconds: 2 * 3600 + 14 * 60 + 8,
} as const;

export const SHOWCASE_NGOS: ShowcaseNgoCandidate[] = [
  {
    id: "vad-ngo-1",
    rank: 1,
    name: "Seva Ashram Trust",
    neighborhood: "Raopura, Vadodara",
    distanceKm: "1.8 km",
    travelMinutes: "7 min",
    capacityPortions: 150,
    overallScore: 94.2,
    rationale:
      "Closest hot-hold shelter at 1.8 km, but missed its 8-minute confirmation SLA during evening intake.",
    criteria: [
      {
        id: "distance",
        label: "Distance proximity",
        weightLabel: "25% weight",
        valueLabel: "1.8 km",
        score: 97,
      },
      {
        id: "travel_time",
        label: "Live travel time",
        weightLabel: "25% weight",
        valueLabel: "7 mins",
        score: 95,
      },
      {
        id: "capacity",
        label: "NGO remaining capacity",
        weightLabel: "20% weight",
        valueLabel: "150 / 140 portions",
        score: 92,
      },
      {
        id: "compatibility",
        label: "Food compatibility",
        weightLabel: "15% weight",
        valueLabel: "Vegetarian hot-hold",
        score: 96,
      },
      {
        id: "acceptance_history",
        label: "Acceptance history",
        weightLabel: "10% weight",
        valueLabel: "78% SLA",
        score: 78,
      },
      {
        id: "safe_window",
        label: "Remaining safe-use time",
        weightLabel: "10% weight",
        valueLabel: "02h 14m",
        score: 90,
      },
    ],
    stateByStage: {
      match: "pending",
      escalation: "timed_out",
      dispatch: "timed_out",
      otp: "timed_out",
    },
  },
  {
    id: "vad-ngo-2",
    rank: 2,
    name: "Akshay Patra Community Kitchen",
    neighborhood: "Fatehgunj, Vadodara",
    distanceKm: "2.4 km",
    travelMinutes: "9 min",
    capacityPortions: 180,
    overallScore: 91.8,
    rationale:
      "180-portion remaining capacity cleanly absorbs all 140 portions within a 9-minute thermal transit window.",
    criteria: [
      {
        id: "distance",
        label: "Distance proximity",
        weightLabel: "25% weight",
        valueLabel: "2.4 km",
        score: 92,
      },
      {
        id: "travel_time",
        label: "Live travel time",
        weightLabel: "25% weight",
        valueLabel: "9 mins",
        score: 89,
      },
      {
        id: "capacity",
        label: "NGO remaining capacity",
        weightLabel: "20% weight",
        valueLabel: "180 / 140 portions",
        score: 95,
      },
      {
        id: "compatibility",
        label: "Food compatibility",
        weightLabel: "15% weight",
        valueLabel: "Vegetarian hot-hold",
        score: 100,
      },
      {
        id: "acceptance_history",
        label: "Acceptance history",
        weightLabel: "10% weight",
        valueLabel: "95% SLA",
        score: 95,
      },
      {
        id: "safe_window",
        label: "Remaining safe-use time",
        weightLabel: "10% weight",
        valueLabel: "02h 06m",
        score: 86,
      },
    ],
    stateByStage: {
      match: "standby",
      escalation: "accepted",
      dispatch: "accepted",
      otp: "accepted",
    },
  },
  {
    id: "vad-ngo-3",
    rank: 3,
    name: "Navjeevan Shelter Home",
    neighborhood: "Sayajigunj, Vadodara",
    distanceKm: "3.1 km",
    travelMinutes: "12 min",
    capacityPortions: 120,
    overallScore: 84.5,
    rationale:
      "Verified backup kitchen; slightly lower score because capacity covers 120 of 140 portions.",
    criteria: [
      {
        id: "distance",
        label: "Distance proximity",
        weightLabel: "25% weight",
        valueLabel: "3.1 km",
        score: 86,
      },
      {
        id: "travel_time",
        label: "Live travel time",
        weightLabel: "25% weight",
        valueLabel: "12 mins",
        score: 82,
      },
      {
        id: "capacity",
        label: "NGO remaining capacity",
        weightLabel: "20% weight",
        valueLabel: "120 / 140 portions",
        score: 79,
      },
      {
        id: "compatibility",
        label: "Food compatibility",
        weightLabel: "15% weight",
        valueLabel: "Vegetarian hot-hold",
        score: 95,
      },
      {
        id: "acceptance_history",
        label: "Acceptance history",
        weightLabel: "10% weight",
        valueLabel: "89% SLA",
        score: 89,
      },
      {
        id: "safe_window",
        label: "Remaining safe-use time",
        weightLabel: "10% weight",
        valueLabel: "02h 06m",
        score: 82,
      },
    ],
    stateByStage: {
      match: "standby",
      escalation: "standby",
      dispatch: "standby",
      otp: "standby",
    },
  },
];

export const RESCUE_STAGES: RescueStageConfig[] = [
  {
    id: "match",
    stepLabel: "1. AI Match",
    summary:
      "AI extracts 140 hot-hold portions and dispatches an 8-minute offer to the top-ranked NGO.",
    escalationBanner: {
      variant: "info",
      title: "Offer dispatched to NGO #1 (08:00 response SLA active)",
      detail:
        "Seva Ashram Trust ranked 94.2/100 and received the primary rescue offer. Backup kitchens remain on automatic standby.",
    },
    volunteer: {
      name: "Rohan Patel",
      initials: "RP",
      vehicle: "Insulated Van (GJ-06)",
      statusLabel: "Pre-assigned standby",
      statusTone: "secondary",
      etaText: "Standing by 1.2 km from Alkapuri",
      progressPercent: 25,
    },
    donorOtp: {
      code: "4829",
      statusLabel: "Generated for kitchen release",
      verified: false,
    },
    ngoOtp: {
      code: "9154",
      statusLabel: "Issued upon NGO confirmation",
      verified: false,
    },
    countdownOffsetSeconds: 2 * 3600 + 14 * 60 + 8,
  },
  {
    id: "escalation",
    stepLabel: "2. Auto-Escalation",
    summary:
      "NGO #1 misses the 8-minute confirmation window; the system locks the expired offer and routes to NGO #2.",
    escalationBanner: {
      variant: "warning",
      title: "Automatic escalation triggered at T+08:00",
      detail:
        "Seva Ashram Trust did not respond within 8 minutes. Offer automatically transferred to NGO #2: Akshay Patra Community Kitchen — Fatehgunj (Accepted in 38s).",
    },
    volunteer: {
      name: "Rohan Patel",
      initials: "RP",
      vehicle: "Insulated Van (GJ-06)",
      statusLabel: "En route to donor",
      statusTone: "warning",
      etaText: "4 mins to Royal Orchid Banquet",
      progressPercent: 48,
    },
    donorOtp: {
      code: "4829",
      statusLabel: "Ready at Alkapuri loading bay",
      verified: false,
    },
    ngoOtp: {
      code: "9154",
      statusLabel: "Assigned to Fatehgunj kitchen",
      verified: false,
    },
    countdownOffsetSeconds: 2 * 3600 + 5 * 60 + 30,
  },
  {
    id: "dispatch",
    stepLabel: "3. Volunteer Pickup",
    summary:
      "Donor Pickup OTP #1 is verified at 65°C; volunteer transports sealed gastro pans to Fatehgunj.",
    escalationBanner: {
      variant: "info",
      title: "Donor pickup verified — thermal transit active",
      detail:
        "Batch #FR-2048 sealed at 65°C after Donor OTP #1 confirmation. Akshay Patra receiving bay alerted with live arrival ETA.",
    },
    volunteer: {
      name: "Rohan Patel",
      initials: "RP",
      vehicle: "Insulated Van (GJ-06)",
      statusLabel: "En route to NGO",
      statusTone: "success",
      etaText: "6 mins ETA, 1.4 km remaining",
      progressPercent: 76,
    },
    donorOtp: {
      code: "4829",
      statusLabel: "Verified at 19:42 IST",
      verified: true,
    },
    ngoOtp: {
      code: "9154",
      statusLabel: "Awaiting NGO receiving desk",
      verified: false,
    },
    countdownOffsetSeconds: 1 * 3600 + 52 * 60 + 15,
  },
  {
    id: "otp",
    stepLabel: "4. Dual-OTP Verified",
    summary:
      "NGO Delivery OTP #2 confirms arrival at 61°C with 01h 40m of safe-use buffer remaining.",
    escalationBanner: {
      variant: "success",
      title: "Rescue completed before safe-use deadline",
      detail:
        "Both OTP checkpoints confirmed. 140 portions delivered to Akshay Patra Community Kitchen with 01h 40m remaining.",
    },
    volunteer: {
      name: "Rohan Patel",
      initials: "RP",
      vehicle: "Insulated Van (GJ-06)",
      statusLabel: "Delivery verified",
      statusTone: "success",
      etaText: "Arrived at Fatehgunj kitchen (61°C)",
      progressPercent: 100,
    },
    donorOtp: {
      code: "4829",
      statusLabel: "Verified at 19:42 IST",
      verified: true,
    },
    ngoOtp: {
      code: "9154",
      statusLabel: "Verified at 20:06 IST",
      verified: true,
    },
    countdownOffsetSeconds: 1 * 3600 + 40 * 60 + 0,
  },
];

export const ESCALATION_TIMELINE: EscalationEventStep[] = [
  {
    id: "esc-1",
    timestamp: "T+00:00",
    statusTag: "Offer dispatched",
    tone: "neutral",
    title: "Primary Offer to NGO #1",
    description:
      "AI routes the 140-portion Vadodara batch to Seva Ashram Trust with an 8-minute confirmation countdown.",
  },
  {
    id: "esc-2",
    timestamp: "T+08:00",
    statusTag: "Timeout detected",
    tone: "warning",
    title: "Unanswered Offer Locked",
    description:
      "No response arrives before the SLA expires. The stale offer is locked immediately to prevent duplicate claims.",
  },
  {
    id: "esc-3",
    timestamp: "T+08:01",
    statusTag: "Auto re-route",
    tone: "primary",
    title: "Instant Failover to NGO #2",
    description:
      "Akshay Patra Community Kitchen receives the pre-scored offer and confirms capacity in 38 seconds.",
  },
  {
    id: "esc-4",
    timestamp: "T+34:00",
    statusTag: "Rescued on time",
    tone: "success",
    title: "Delivered Before Deadline",
    description:
      "Dual-OTP handoff completes at 61°C with 01h 40m of safe-use buffer still intact.",
  },
];
