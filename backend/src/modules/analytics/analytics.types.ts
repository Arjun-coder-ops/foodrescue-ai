import type { FoodCategory, FoodType, QuantityUnit } from "../listings/listing.types.js";
import type { RescueStatus } from "../pickups/pickup.types.js";

export const ANALYTICS_INTERVALS = ["daily", "weekly", "monthly"] as const;
export type AnalyticsInterval = (typeof ANALYTICS_INTERVALS)[number];

export interface QuantityTotalsByUnit {
  plates: number;
  kg: number;
  packets: number;
  litres: number;
}

export interface PlatformOverviewAnalytics {
  totalListingsCreated: number;
  totalCompletedRescues: number;
  totalCancelledRescues: number;
  totalActiveRescues: number;
  totalVerifiedNgos: number;
  totalRegisteredDonors: number;
  totalRegisteredVolunteers: number;
  quantityRescuedByUnit: QuantityTotalsByUnit;
  uniqueDonorsWithCompletedRescue: number;
  uniqueNgosWithCompletedRescue: number;
}

export interface ImpactTrendPoint {
  period: string;
  completedRescues: number;
  quantityRescuedByUnit: QuantityTotalsByUnit;
}

export interface TrendFilterQuery {
  interval: AnalyticsInterval;
  startDate?: Date;
  endDate?: Date;
}

export interface TrendResponseMeta {
  interval: AnalyticsInterval;
  timezone: "UTC";
  startDate: string | null;
  endDate: string | null;
}

export interface DonorAnalyticsQuery extends TrendFilterQuery {
  page: number;
  limit: number;
}

export interface DonorRecentCompletedRescue {
  rescueId: string;
  listingId: string;
  foodName: string;
  category: FoodCategory;
  foodType: FoodType;
  quantity: number;
  quantityUnit: QuantityUnit;
  ngoOrganizationName: string;
  deliveredAt: Date;
}

export interface DonorAnalyticsSummary {
  totalListingsCreated: number;
  totalCompletedRescues: number;
  activeListings: number;
  cancelledListings: number;
  quantityRescuedByUnit: QuantityTotalsByUnit;
}

export interface DonorAnalyticsReport {
  summary: DonorAnalyticsSummary;
  recentCompletedRescues: DonorRecentCompletedRescue[];
  completionTrend: ImpactTrendPoint[];
}

export interface NgoAnalyticsQuery extends TrendFilterQuery {
  page: number;
  limit: number;
}

export interface NgoRecentCompletedRescue {
  rescueId: string;
  listingId: string;
  foodName: string;
  category: FoodCategory;
  foodType: FoodType;
  quantity: number;
  quantityUnit: QuantityUnit;
  deliveredAt: Date;
}

export interface NgoAnalyticsSummary {
  totalAcceptedOffers: number;
  totalCompletedRescuesReceived: number;
  activeAssignedRescues: number;
  cancelledRescues: number;
  quantityReceivedByUnit: QuantityTotalsByUnit;
}

export interface NgoAnalyticsReport {
  summary: NgoAnalyticsSummary;
  recentCompletedRescues: NgoRecentCompletedRescue[];
  completionTrend: ImpactTrendPoint[];
}

export interface VolunteerAnalyticsQuery {
  page: number;
  limit: number;
}

export interface VolunteerRecentDelivery {
  rescueId: string;
  listingId: string;
  foodName: string;
  category: FoodCategory;
  foodType: FoodType;
  quantity: number;
  quantityUnit: QuantityUnit;
  assignedAt: Date;
  deliveredAt: Date;
}

export interface VolunteerCompletionRate {
  percentage: number;
  numerator: number;
  denominator: number;
  definition: string;
}

export interface VolunteerAnalyticsSummary {
  totalAssignedRescues: number;
  totalCompletedDeliveries: number;
  activeAssignments: number;
  cancelledAssignments: number;
  deliveryCompletionRate: VolunteerCompletionRate;
}

export interface VolunteerAnalyticsReport {
  summary: VolunteerAnalyticsSummary;
  recentDeliveries: VolunteerRecentDelivery[];
}

export interface AdminAnalyticsFilterQuery {
  startDate?: Date;
  endDate?: Date;
  status?: RescueStatus;
  category?: FoodCategory;
  foodType?: FoodType;
  city?: string;
  district?: string;
}

export interface AdminTrendsFilterQuery extends AdminAnalyticsFilterQuery {
  interval: AnalyticsInterval;
}

export interface AdminFilteredRescueBreakdown {
  totalMatchingRescues: number;
  completedRescues: number;
  activeRescues: number;
  cancelledRescues: number;
  quantityRescuedByUnit: QuantityTotalsByUnit;
}

export interface AdminOverviewAnalytics extends PlatformOverviewAnalytics {
  filteredReport: AdminFilteredRescueBreakdown;
}

export interface AdminAnalyticsMeta {
  timezone: "UTC";
  filters: {
    startDate: string | null;
    endDate: string | null;
    status: RescueStatus | null;
    category: FoodCategory | null;
    foodType: FoodType | null;
    city: string | null;
    district: string | null;
  };
  limitations: string[];
}

export interface AdminTrendMeta extends AdminAnalyticsMeta {
  interval: AnalyticsInterval;
}
