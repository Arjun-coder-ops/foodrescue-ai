import { isDatabaseConnected } from "../../config/database.js";
import { ApiError } from "../../utils/apiError.js";
import type { PaginationMeta } from "../listings/listing.types.js";
import {
  mongoNgoRepository,
  type NgoRepository,
} from "../ngos/ngo.service.js";
import {
  mongoAnalyticsRepository,
  type AnalyticsRepository,
} from "./analytics.repository.js";
import type {
  AdminAnalyticsFilterQuery,
  AdminAnalyticsMeta,
  AdminOverviewAnalytics,
  AdminTrendMeta,
  AdminTrendsFilterQuery,
  DonorAnalyticsQuery,
  DonorAnalyticsReport,
  ImpactTrendPoint,
  NgoAnalyticsQuery,
  NgoAnalyticsReport,
  PlatformOverviewAnalytics,
  TrendFilterQuery,
  TrendResponseMeta,
  VolunteerAnalyticsQuery,
  VolunteerAnalyticsReport,
} from "./analytics.types.js";

const ADMIN_SCHEMA_LIMITATIONS = [
  "city and district filters match the receiving NGO profile (ngos.city / ngos.district) because food listings store free-text pickupAddress rather than structured city/district fields.",
  "Only rescues with FoodRescue.status === 'delivered' are counted toward completed rescues and quantityRescuedByUnit totals.",
];

export interface AnalyticsServiceDependencies {
  analyticsRepository?: AnalyticsRepository;
  ngoRepository?: NgoRepository;
  checkDatabaseReady?: () => boolean;
}

export interface AnalyticsService {
  getPlatformOverview(): Promise<PlatformOverviewAnalytics>;
  getImpactTrends(query: TrendFilterQuery): Promise<{
    trends: ImpactTrendPoint[];
    meta: TrendResponseMeta;
  }>;
  getDonorAnalytics(
    donorId: string,
    query: DonorAnalyticsQuery
  ): Promise<{
    report: DonorAnalyticsReport;
    meta: PaginationMeta & TrendResponseMeta;
  }>;
  getNgoAnalytics(
    ngoUserId: string,
    query: NgoAnalyticsQuery
  ): Promise<{
    report: NgoAnalyticsReport;
    meta: PaginationMeta & TrendResponseMeta;
  }>;
  getVolunteerAnalytics(
    volunteerId: string,
    query: VolunteerAnalyticsQuery
  ): Promise<{
    report: VolunteerAnalyticsReport;
    meta: PaginationMeta;
  }>;
  getAdminOverview(filters: AdminAnalyticsFilterQuery): Promise<{
    overview: AdminOverviewAnalytics;
    meta: AdminAnalyticsMeta;
  }>;
  getAdminTrends(filters: AdminTrendsFilterQuery): Promise<{
    trends: ImpactTrendPoint[];
    meta: AdminTrendMeta;
  }>;
}

function buildPaginationMeta(
  page: number,
  limit: number,
  total: number
): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}

function buildTrendMeta(query: TrendFilterQuery): TrendResponseMeta {
  return {
    interval: query.interval,
    timezone: "UTC",
    startDate: query.startDate ? query.startDate.toISOString() : null,
    endDate: query.endDate ? query.endDate.toISOString() : null,
  };
}

function buildAdminMeta(filters: AdminAnalyticsFilterQuery): AdminAnalyticsMeta {
  return {
    timezone: "UTC",
    filters: {
      startDate: filters.startDate ? filters.startDate.toISOString() : null,
      endDate: filters.endDate ? filters.endDate.toISOString() : null,
      status: filters.status ?? null,
      category: filters.category ?? null,
      foodType: filters.foodType ?? null,
      city: filters.city ?? null,
      district: filters.district ?? null,
    },
    limitations: [...ADMIN_SCHEMA_LIMITATIONS],
  };
}

export function createAnalyticsService(
  deps: AnalyticsServiceDependencies = {}
): AnalyticsService {
  const analyticsRepository =
    deps.analyticsRepository ?? mongoAnalyticsRepository;
  const ngoRepository = deps.ngoRepository ?? mongoNgoRepository;
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;

  function assertDatabaseReady(): void {
    if (!checkDatabaseReady()) {
      throw new ApiError(
        503,
        "Database service is currently unavailable.",
        "DATABASE_UNAVAILABLE"
      );
    }
  }

  return {
    async getPlatformOverview(): Promise<PlatformOverviewAnalytics> {
      assertDatabaseReady();
      return analyticsRepository.getPlatformOverview();
    },

    async getImpactTrends(query: TrendFilterQuery) {
      assertDatabaseReady();
      const trends = await analyticsRepository.getImpactTrends(query);
      return {
        trends,
        meta: buildTrendMeta(query),
      };
    },

    async getDonorAnalytics(donorId: string, query: DonorAnalyticsQuery) {
      assertDatabaseReady();
      const { report, recentTotal } =
        await analyticsRepository.getDonorAnalytics(donorId, query);
      return {
        report,
        meta: {
          ...buildPaginationMeta(query.page, query.limit, recentTotal),
          ...buildTrendMeta(query),
        },
      };
    },

    async getNgoAnalytics(ngoUserId: string, query: NgoAnalyticsQuery) {
      assertDatabaseReady();
      const ngo = await ngoRepository.findByUserId(ngoUserId);
      if (!ngo) {
        throw new ApiError(
          404,
          "NGO profile not found for the authenticated user.",
          "NGO_PROFILE_NOT_FOUND"
        );
      }

      if (ngo.verificationStatus !== "verified") {
        throw new ApiError(
          403,
          "Only verified NGOs can access NGO impact analytics.",
          "NGO_NOT_VERIFIED"
        );
      }

      const { report, recentTotal } = await analyticsRepository.getNgoAnalytics(
        ngo.id,
        query
      );
      return {
        report,
        meta: {
          ...buildPaginationMeta(query.page, query.limit, recentTotal),
          ...buildTrendMeta(query),
        },
      };
    },

    async getVolunteerAnalytics(
      volunteerId: string,
      query: VolunteerAnalyticsQuery
    ) {
      assertDatabaseReady();
      const { report, recentTotal } =
        await analyticsRepository.getVolunteerAnalytics(volunteerId, query);
      return {
        report,
        meta: buildPaginationMeta(query.page, query.limit, recentTotal),
      };
    },

    async getAdminOverview(filters: AdminAnalyticsFilterQuery) {
      assertDatabaseReady();
      const overview = await analyticsRepository.getAdminOverview(filters);
      return {
        overview,
        meta: buildAdminMeta(filters),
      };
    },

    async getAdminTrends(filters: AdminTrendsFilterQuery) {
      assertDatabaseReady();
      const trends = await analyticsRepository.getAdminTrends(filters);
      return {
        trends,
        meta: {
          interval: filters.interval,
          ...buildAdminMeta(filters),
        },
      };
    },
  };
}

export const defaultAnalyticsService: AnalyticsService =
  createAnalyticsService();
