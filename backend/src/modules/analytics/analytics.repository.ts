import { Types, type PipelineStage } from "mongoose";
import { FoodListingModel } from "../listings/listing.model.js";
import type {
  FoodCategory,
  FoodType,
  QuantityUnit,
} from "../listings/listing.types.js";
import { FoodOfferModel } from "../matching/matching.model.js";
import { NgoModel } from "../ngos/ngo.model.js";
import { FoodRescueModel } from "../pickups/pickup.model.js";
import { UserModel } from "../users/user.model.js";
import type {
  AdminAnalyticsFilterQuery,
  AdminOverviewAnalytics,
  AdminTrendsFilterQuery,
  AnalyticsInterval,
  DonorAnalyticsQuery,
  DonorAnalyticsReport,
  DonorRecentCompletedRescue,
  ImpactTrendPoint,
  NgoAnalyticsQuery,
  NgoAnalyticsReport,
  NgoRecentCompletedRescue,
  PlatformOverviewAnalytics,
  QuantityTotalsByUnit,
  TrendFilterQuery,
  VolunteerAnalyticsQuery,
  VolunteerAnalyticsReport,
  VolunteerRecentDelivery,
} from "./analytics.types.js";

export function createEmptyQuantityTotals(): QuantityTotalsByUnit {
  return {
    plates: 0,
    kg: 0,
    packets: 0,
    litres: 0,
  };
}

export function roundMetricValue(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function getIntervalDateFormat(interval: AnalyticsInterval): string {
  switch (interval) {
    case "daily":
      return "%Y-%m-%d";
    case "weekly":
      return "%G-W%V";
    case "monthly":
      return "%Y-%m";
  }
}

export function formatUtcDateToPeriod(
  date: Date,
  interval: AnalyticsInterval
): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  if (interval === "daily") {
    return `${year}-${month}-${day}`;
  }
  if (interval === "monthly") {
    return `${year}-${month}`;
  }

  // ISO-8601 week calculation in UTC matching MongoDB %G-W%V
  const utcDate = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const dayNum = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
  const isoYear = utcDate.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(
    ((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${isoYear}-W${String(weekNo).padStart(2, "0")}`;
}

function escapeRegexLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mapUnitRowsToTotals(
  rows: Array<{ _id?: string; unit?: string; total: number }>
): QuantityTotalsByUnit {
  const totals = createEmptyQuantityTotals();
  for (const row of rows) {
    const unit = (row.unit ?? row._id) as QuantityUnit | undefined;
    if (unit && unit in totals) {
      totals[unit] = roundMetricValue(totals[unit] + row.total);
    }
  }
  return totals;
}

function buildEffectiveDateRangeMatch(
  fieldName: string,
  startDate?: Date,
  endDate?: Date
): Record<string, unknown> | null {
  if (!startDate && !endDate) return null;
  const range: Record<string, Date> = {};
  if (startDate) range.$gte = startDate;
  if (endDate) range.$lte = endDate;
  return { [fieldName]: range };
}

function buildAdminListingAndNgoLookupStages(
  filters: Pick<
    AdminAnalyticsFilterQuery,
    "category" | "foodType" | "city" | "district"
  >,
  includeListing: boolean
): PipelineStage[] {
  const stages: PipelineStage[] = [];

  if (includeListing || filters.category || filters.foodType) {
    stages.push({
      $lookup: {
        from: "food_listings",
        localField: "listingId",
        foreignField: "_id",
        pipeline: [
          {
            $project: {
              category: 1,
              foodType: 1,
              quantity: 1,
              quantityUnit: 1,
            },
          },
        ],
        as: "listing",
      },
    });
    stages.push({ $unwind: "$listing" });

    const listingMatch: Record<string, unknown> = {};
    if (filters.category) listingMatch["listing.category"] = filters.category;
    if (filters.foodType) listingMatch["listing.foodType"] = filters.foodType;
    if (Object.keys(listingMatch).length > 0) {
      stages.push({ $match: listingMatch });
    }
  }

  if (filters.city || filters.district) {
    stages.push({
      $lookup: {
        from: "ngos",
        localField: "ngoId",
        foreignField: "_id",
        pipeline: [{ $project: { city: 1, district: 1 } }],
        as: "ngo",
      },
    });
    stages.push({ $unwind: "$ngo" });

    const ngoMatch: Record<string, unknown> = {};
    if (filters.city) {
      ngoMatch["ngo.city"] = {
        $regex: `^${escapeRegexLiteral(filters.city)}$`,
        $options: "i",
      };
    }
    if (filters.district) {
      ngoMatch["ngo.district"] = {
        $regex: `^${escapeRegexLiteral(filters.district)}$`,
        $options: "i",
      };
    }
    stages.push({ $match: ngoMatch });
  }

  return stages;
}

function mapTrendFacetRows(
  rows: Array<{
    _id: string;
    completedRescues: number;
    units: Array<{ unit: QuantityUnit; total: number }>;
  }>
): ImpactTrendPoint[] {
  return rows.map((row) => ({
    period: row._id,
    completedRescues: row.completedRescues,
    quantityRescuedByUnit: mapUnitRowsToTotals(row.units),
  }));
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
}

export interface AnalyticsRepository {
  getPlatformOverview(): Promise<PlatformOverviewAnalytics>;
  getImpactTrends(query: TrendFilterQuery): Promise<ImpactTrendPoint[]>;
  getDonorAnalytics(
    donorId: string,
    query: DonorAnalyticsQuery
  ): Promise<{
    report: DonorAnalyticsReport;
    recentTotal: number;
  }>;
  getNgoAnalytics(
    ngoId: string,
    query: NgoAnalyticsQuery
  ): Promise<{
    report: NgoAnalyticsReport;
    recentTotal: number;
  }>;
  getVolunteerAnalytics(
    volunteerId: string,
    query: VolunteerAnalyticsQuery
  ): Promise<{
    report: VolunteerAnalyticsReport;
    recentTotal: number;
  }>;
  getAdminOverview(
    filters: AdminAnalyticsFilterQuery
  ): Promise<AdminOverviewAnalytics>;
  getAdminTrends(filters: AdminTrendsFilterQuery): Promise<ImpactTrendPoint[]>;
}

export const mongoAnalyticsRepository: AnalyticsRepository = {
  async getPlatformOverview(): Promise<PlatformOverviewAnalytics> {
    const [totalListingsCreated, userRoleCounts, totalVerifiedNgos, rescueFacet] =
      await Promise.all([
        FoodListingModel.countDocuments({}),
        UserModel.aggregate<{ _id: string; count: number }>([
          { $match: { role: { $in: ["donor", "volunteer"] } } },
          { $group: { _id: "$role", count: { $sum: 1 } } },
        ]),
        NgoModel.countDocuments({ verificationStatus: "verified" }),
        FoodRescueModel.aggregate<{
          statusCounts: Array<{ _id: string; count: number }>;
          byUnit: Array<{ _id: QuantityUnit; total: number }>;
          uniqueActors: Array<{ uniqueDonors: number; uniqueNgos: number }>;
        }>([
          {
            $facet: {
              statusCounts: [
                { $group: { _id: "$status", count: { $sum: 1 } } },
              ],
              byUnit: [
                { $match: { status: "delivered" } },
                {
                  $lookup: {
                    from: "food_listings",
                    localField: "listingId",
                    foreignField: "_id",
                    pipeline: [{ $project: { quantity: 1, quantityUnit: 1 } }],
                    as: "listing",
                  },
                },
                { $unwind: "$listing" },
                {
                  $group: {
                    _id: "$listing.quantityUnit",
                    total: { $sum: "$listing.quantity" },
                  },
                },
              ],
              uniqueActors: [
                { $match: { status: "delivered" } },
                {
                  $group: {
                    _id: null,
                    donors: { $addToSet: "$donorId" },
                    ngos: { $addToSet: "$ngoId" },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    uniqueDonors: { $size: "$donors" },
                    uniqueNgos: { $size: "$ngos" },
                  },
                },
              ],
            },
          },
        ]),
      ]);

    let totalRegisteredDonors = 0;
    let totalRegisteredVolunteers = 0;
    for (const row of userRoleCounts) {
      if (row._id === "donor") totalRegisteredDonors = row.count;
      if (row._id === "volunteer") totalRegisteredVolunteers = row.count;
    }

    const facetResult = rescueFacet[0] ?? {
      statusCounts: [],
      byUnit: [],
      uniqueActors: [],
    };

    let totalCompletedRescues = 0;
    let totalCancelledRescues = 0;
    let totalActiveRescues = 0;

    for (const row of facetResult.statusCounts) {
      if (row._id === "delivered") totalCompletedRescues = row.count;
      else if (row._id === "cancelled") totalCancelledRescues = row.count;
      else if (row._id === "assigned" || row._id === "in_transit") {
        totalActiveRescues += row.count;
      }
    }

    const uniqueActors = facetResult.uniqueActors[0] ?? {
      uniqueDonors: 0,
      uniqueNgos: 0,
    };

    return {
      totalListingsCreated,
      totalCompletedRescues,
      totalCancelledRescues,
      totalActiveRescues,
      totalVerifiedNgos,
      totalRegisteredDonors,
      totalRegisteredVolunteers,
      quantityRescuedByUnit: mapUnitRowsToTotals(facetResult.byUnit),
      uniqueDonorsWithCompletedRescue: uniqueActors.uniqueDonors,
      uniqueNgosWithCompletedRescue: uniqueActors.uniqueNgos,
    };
  },

  async getImpactTrends(query: TrendFilterQuery): Promise<ImpactTrendPoint[]> {
    const format = getIntervalDateFormat(query.interval);
    const pipeline: PipelineStage[] = [
      { $match: { status: "delivered" } },
      {
        $addFields: {
          effectiveDeliveredAt: {
            $ifNull: ["$deliveryOtp.verifiedAt", "$updatedAt"],
          },
        },
      },
    ];

    const dateMatch = buildEffectiveDateRangeMatch(
      "effectiveDeliveredAt",
      query.startDate,
      query.endDate
    );
    if (dateMatch) {
      pipeline.push({ $match: dateMatch });
    }

    pipeline.push(
      {
        $lookup: {
          from: "food_listings",
          localField: "listingId",
          foreignField: "_id",
          pipeline: [{ $project: { quantity: 1, quantityUnit: 1 } }],
          as: "listing",
        },
      },
      { $unwind: "$listing" },
      {
        $group: {
          _id: {
            period: {
              $dateToString: {
                format,
                date: "$effectiveDeliveredAt",
                timezone: "UTC",
              },
            },
            unit: "$listing.quantityUnit",
          },
          rescuesCount: { $sum: 1 },
          totalQuantity: { $sum: "$listing.quantity" },
        },
      },
      {
        $group: {
          _id: "$_id.period",
          completedRescues: { $sum: "$rescuesCount" },
          units: {
            $push: {
              unit: "$_id.unit",
              total: "$totalQuantity",
            },
          },
        },
      },
      { $sort: { _id: 1 } }
    );

    const rows = await FoodRescueModel.aggregate<{
      _id: string;
      completedRescues: number;
      units: Array<{ unit: QuantityUnit; total: number }>;
    }>(pipeline);

    return mapTrendFacetRows(rows);
  },

  async getDonorAnalytics(
    donorId: string,
    query: DonorAnalyticsQuery
  ): Promise<{
    report: DonorAnalyticsReport;
    recentTotal: number;
  }> {
    const donorObjectId = new Types.ObjectId(donorId);
    const format = getIntervalDateFormat(query.interval);
    const skip = (query.page - 1) * query.limit;
    const dateMatch = buildEffectiveDateRangeMatch(
      "effectiveDeliveredAt",
      query.startDate,
      query.endDate
    );

    const trendStages: PipelineStage[] = [];
    if (dateMatch) {
      trendStages.push({ $match: dateMatch });
    }
    trendStages.push(
      {
        $lookup: {
          from: "food_listings",
          localField: "listingId",
          foreignField: "_id",
          pipeline: [{ $project: { quantity: 1, quantityUnit: 1 } }],
          as: "listing",
        },
      },
      { $unwind: "$listing" },
      {
        $group: {
          _id: {
            period: {
              $dateToString: {
                format,
                date: "$effectiveDeliveredAt",
                timezone: "UTC",
              },
            },
            unit: "$listing.quantityUnit",
          },
          rescuesCount: { $sum: 1 },
          totalQuantity: { $sum: "$listing.quantity" },
        },
      },
      {
        $group: {
          _id: "$_id.period",
          completedRescues: { $sum: "$rescuesCount" },
          units: {
            $push: { unit: "$_id.unit", total: "$totalQuantity" },
          },
        },
      },
      { $sort: { _id: 1 } }
    );

    const [listingCounts, rescueFacet] = await Promise.all([
      FoodListingModel.aggregate<{ _id: string; count: number }>([
        { $match: { donorId: donorObjectId } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      FoodRescueModel.aggregate<{
        completedTotal: Array<{ count: number }>;
        byUnit: Array<{ _id: QuantityUnit; total: number }>;
        recentItems: Array<{
          _id: Types.ObjectId;
          listingId: Types.ObjectId;
          effectiveDeliveredAt: Date;
          listing: {
            foodName: string;
            category: FoodCategory;
            foodType: FoodType;
            quantity: number;
            quantityUnit: QuantityUnit;
          };
          ngo: {
            organizationName: string;
          };
        }>;
        trend: Array<{
          _id: string;
          completedRescues: number;
          units: Array<{ unit: QuantityUnit; total: number }>;
        }>;
      }>([
        { $match: { donorId: donorObjectId, status: "delivered" } },
        {
          $addFields: {
            effectiveDeliveredAt: {
              $ifNull: ["$deliveryOtp.verifiedAt", "$updatedAt"],
            },
          },
        },
        {
          $facet: {
            completedTotal: [{ $count: "count" }],
            byUnit: [
              {
                $lookup: {
                  from: "food_listings",
                  localField: "listingId",
                  foreignField: "_id",
                  pipeline: [{ $project: { quantity: 1, quantityUnit: 1 } }],
                  as: "listing",
                },
              },
              { $unwind: "$listing" },
              {
                $group: {
                  _id: "$listing.quantityUnit",
                  total: { $sum: "$listing.quantity" },
                },
              },
            ],
            recentItems: [
              { $sort: { effectiveDeliveredAt: -1, _id: -1 } },
              { $skip: skip },
              { $limit: query.limit },
              {
                $lookup: {
                  from: "food_listings",
                  localField: "listingId",
                  foreignField: "_id",
                  pipeline: [
                    {
                      $project: {
                        foodName: 1,
                        category: 1,
                        foodType: 1,
                        quantity: 1,
                        quantityUnit: 1,
                      },
                    },
                  ],
                  as: "listing",
                },
              },
              { $unwind: "$listing" },
              {
                $lookup: {
                  from: "ngos",
                  localField: "ngoId",
                  foreignField: "_id",
                  pipeline: [{ $project: { organizationName: 1 } }],
                  as: "ngo",
                },
              },
              { $unwind: "$ngo" },
            ],
            trend: trendStages as PipelineStage.FacetPipelineStage[],
          },
        },
      ]),
    ]);

    let totalListingsCreated = 0;
    let activeListings = 0;
    let cancelledListings = 0;
    for (const row of listingCounts) {
      totalListingsCreated += row.count;
      if (row._id === "available" || row._id === "reserved") {
        activeListings += row.count;
      } else if (row._id === "cancelled") {
        cancelledListings = row.count;
      }
    }

    const facet = rescueFacet[0] ?? {
      completedTotal: [],
      byUnit: [],
      recentItems: [],
      trend: [],
    };
    const totalCompletedRescues = facet.completedTotal[0]?.count ?? 0;

    const recentCompletedRescues: DonorRecentCompletedRescue[] =
      facet.recentItems.map((item) => ({
        rescueId: String(item._id),
        listingId: String(item.listingId),
        foodName: item.listing.foodName,
        category: item.listing.category,
        foodType: item.listing.foodType,
        quantity: item.listing.quantity,
        quantityUnit: item.listing.quantityUnit,
        ngoOrganizationName: item.ngo.organizationName,
        deliveredAt: item.effectiveDeliveredAt,
      }));

    return {
      report: {
        summary: {
          totalListingsCreated,
          totalCompletedRescues,
          activeListings,
          cancelledListings,
          quantityRescuedByUnit: mapUnitRowsToTotals(facet.byUnit),
        },
        recentCompletedRescues,
        completionTrend: mapTrendFacetRows(facet.trend),
      },
      recentTotal: totalCompletedRescues,
    };
  },

  async getNgoAnalytics(
    ngoId: string,
    query: NgoAnalyticsQuery
  ): Promise<{
    report: NgoAnalyticsReport;
    recentTotal: number;
  }> {
    const ngoObjectId = new Types.ObjectId(ngoId);
    const format = getIntervalDateFormat(query.interval);
    const skip = (query.page - 1) * query.limit;
    const dateMatch = buildEffectiveDateRangeMatch(
      "effectiveDeliveredAt",
      query.startDate,
      query.endDate
    );

    const trendStages: PipelineStage.FacetPipelineStage[] = [
      { $match: { status: "delivered" } },
      ...(dateMatch ? [{ $match: dateMatch }] : []),
      {
        $lookup: {
          from: "food_listings",
          localField: "listingId",
          foreignField: "_id",
          pipeline: [{ $project: { quantity: 1, quantityUnit: 1 } }],
          as: "listing",
        },
      },
      { $unwind: "$listing" },
      {
        $group: {
          _id: {
            period: {
              $dateToString: {
                format,
                date: "$effectiveDeliveredAt",
                timezone: "UTC",
              },
            },
            unit: "$listing.quantityUnit",
          },
          rescuesCount: { $sum: 1 },
          totalQuantity: { $sum: "$listing.quantity" },
        },
      },
      {
        $group: {
          _id: "$_id.period",
          completedRescues: { $sum: "$rescuesCount" },
          units: {
            $push: { unit: "$_id.unit", total: "$totalQuantity" },
          },
        },
      },
      { $sort: { _id: 1 } },
    ];

    const [totalAcceptedOffers, rescueFacet] = await Promise.all([
      FoodOfferModel.countDocuments({
        ngoId: ngoObjectId,
        status: "accepted",
      }),
      FoodRescueModel.aggregate<{
        statusCounts: Array<{ _id: string; count: number }>;
        byUnit: Array<{ _id: QuantityUnit; total: number }>;
        recentItems: Array<{
          _id: Types.ObjectId;
          listingId: Types.ObjectId;
          effectiveDeliveredAt: Date;
          listing: {
            foodName: string;
            category: FoodCategory;
            foodType: FoodType;
            quantity: number;
            quantityUnit: QuantityUnit;
          };
        }>;
        trend: Array<{
          _id: string;
          completedRescues: number;
          units: Array<{ unit: QuantityUnit; total: number }>;
        }>;
      }>([
        { $match: { ngoId: ngoObjectId } },
        {
          $addFields: {
            effectiveDeliveredAt: {
              $ifNull: ["$deliveryOtp.verifiedAt", "$updatedAt"],
            },
          },
        },
        {
          $facet: {
            statusCounts: [
              { $group: { _id: "$status", count: { $sum: 1 } } },
            ],
            byUnit: [
              { $match: { status: "delivered" } },
              {
                $lookup: {
                  from: "food_listings",
                  localField: "listingId",
                  foreignField: "_id",
                  pipeline: [{ $project: { quantity: 1, quantityUnit: 1 } }],
                  as: "listing",
                },
              },
              { $unwind: "$listing" },
              {
                $group: {
                  _id: "$listing.quantityUnit",
                  total: { $sum: "$listing.quantity" },
                },
              },
            ],
            recentItems: [
              { $match: { status: "delivered" } },
              { $sort: { effectiveDeliveredAt: -1, _id: -1 } },
              { $skip: skip },
              { $limit: query.limit },
              {
                $lookup: {
                  from: "food_listings",
                  localField: "listingId",
                  foreignField: "_id",
                  pipeline: [
                    {
                      $project: {
                        foodName: 1,
                        category: 1,
                        foodType: 1,
                        quantity: 1,
                        quantityUnit: 1,
                      },
                    },
                  ],
                  as: "listing",
                },
              },
              { $unwind: "$listing" },
            ],
            trend: trendStages,
          },
        },
      ]),
    ]);

    const facet = rescueFacet[0] ?? {
      statusCounts: [],
      byUnit: [],
      recentItems: [],
      trend: [],
    };

    let totalCompletedRescuesReceived = 0;
    let activeAssignedRescues = 0;
    let cancelledRescues = 0;

    for (const row of facet.statusCounts) {
      if (row._id === "delivered") totalCompletedRescuesReceived = row.count;
      else if (row._id === "cancelled") cancelledRescues = row.count;
      else if (row._id === "assigned" || row._id === "in_transit") {
        activeAssignedRescues += row.count;
      }
    }

    const recentCompletedRescues: NgoRecentCompletedRescue[] =
      facet.recentItems.map((item) => ({
        rescueId: String(item._id),
        listingId: String(item.listingId),
        foodName: item.listing.foodName,
        category: item.listing.category,
        foodType: item.listing.foodType,
        quantity: item.listing.quantity,
        quantityUnit: item.listing.quantityUnit,
        deliveredAt: item.effectiveDeliveredAt,
      }));

    return {
      report: {
        summary: {
          totalAcceptedOffers,
          totalCompletedRescuesReceived,
          activeAssignedRescues,
          cancelledRescues,
          quantityReceivedByUnit: mapUnitRowsToTotals(facet.byUnit),
        },
        recentCompletedRescues,
        completionTrend: mapTrendFacetRows(facet.trend),
      },
      recentTotal: totalCompletedRescuesReceived,
    };
  },

  async getVolunteerAnalytics(
    volunteerId: string,
    query: VolunteerAnalyticsQuery
  ): Promise<{
    report: VolunteerAnalyticsReport;
    recentTotal: number;
  }> {
    const volunteerObjectId = new Types.ObjectId(volunteerId);
    const skip = (query.page - 1) * query.limit;

    const rescueFacet = await FoodRescueModel.aggregate<{
      statusCounts: Array<{ _id: string; count: number }>;
      recentItems: Array<{
        _id: Types.ObjectId;
        listingId: Types.ObjectId;
        assignedAt: Date;
        effectiveDeliveredAt: Date;
        listing: {
          foodName: string;
          category: FoodCategory;
          foodType: FoodType;
          quantity: number;
          quantityUnit: QuantityUnit;
        };
      }>;
    }>([
      { $match: { volunteerId: volunteerObjectId } },
      {
        $addFields: {
          effectiveDeliveredAt: {
            $ifNull: ["$deliveryOtp.verifiedAt", "$updatedAt"],
          },
        },
      },
      {
        $facet: {
          statusCounts: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          recentItems: [
            { $match: { status: "delivered" } },
            { $sort: { effectiveDeliveredAt: -1, _id: -1 } },
            { $skip: skip },
            { $limit: query.limit },
            {
              $lookup: {
                from: "food_listings",
                localField: "listingId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      foodName: 1,
                      category: 1,
                      foodType: 1,
                      quantity: 1,
                      quantityUnit: 1,
                    },
                  },
                ],
                as: "listing",
              },
            },
            { $unwind: "$listing" },
          ],
        },
      },
    ]);

    const facet = rescueFacet[0] ?? {
      statusCounts: [],
      recentItems: [],
    };

    let totalAssignedRescues = 0;
    let totalCompletedDeliveries = 0;
    let activeAssignments = 0;
    let cancelledAssignments = 0;

    for (const row of facet.statusCounts) {
      totalAssignedRescues += row.count;
      if (row._id === "delivered") totalCompletedDeliveries = row.count;
      else if (row._id === "cancelled") cancelledAssignments = row.count;
      else if (row._id === "assigned" || row._id === "in_transit") {
        activeAssignments += row.count;
      }
    }

    const percentage =
      totalAssignedRescues === 0
        ? 0
        : roundMetricValue(
            (totalCompletedDeliveries / totalAssignedRescues) * 100
          );

    const recentDeliveries: VolunteerRecentDelivery[] = facet.recentItems.map(
      (item) => ({
        rescueId: String(item._id),
        listingId: String(item.listingId),
        foodName: item.listing.foodName,
        category: item.listing.category,
        foodType: item.listing.foodType,
        quantity: item.listing.quantity,
        quantityUnit: item.listing.quantityUnit,
        assignedAt: item.assignedAt,
        deliveredAt: item.effectiveDeliveredAt,
      })
    );

    return {
      report: {
        summary: {
          totalAssignedRescues,
          totalCompletedDeliveries,
          activeAssignments,
          cancelledAssignments,
          deliveryCompletionRate: {
            percentage,
            numerator: totalCompletedDeliveries,
            denominator: totalAssignedRescues,
            definition:
              "totalCompletedDeliveries / totalAssignedRescues (all assigned, in_transit, delivered, and cancelled assignments)",
          },
        },
        recentDeliveries,
      },
      recentTotal: totalCompletedDeliveries,
    };
  },

  async getAdminOverview(
    filters: AdminAnalyticsFilterQuery
  ): Promise<AdminOverviewAnalytics> {
    const pipeline: PipelineStage[] = [];
    if (filters.status) {
      pipeline.push({ $match: { status: filters.status } });
    }

    pipeline.push({
      $addFields: {
        effectiveEventAt: {
          $switch: {
            branches: [
              {
                case: { $eq: ["$status", "delivered"] },
                then: { $ifNull: ["$deliveryOtp.verifiedAt", "$updatedAt"] },
              },
              {
                case: { $eq: ["$status", "cancelled"] },
                then: { $ifNull: ["$cancelledAt", "$updatedAt"] },
              },
            ],
            default: "$assignedAt",
          },
        },
      },
    });

    const dateMatch = buildEffectiveDateRangeMatch(
      "effectiveEventAt",
      filters.startDate,
      filters.endDate
    );
    if (dateMatch) {
      pipeline.push({ $match: dateMatch });
    }

    pipeline.push(...buildAdminListingAndNgoLookupStages(filters, true));

    pipeline.push({
      $facet: {
        statusCounts: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        deliveredByUnit: [
          { $match: { status: "delivered" } },
          {
            $group: {
              _id: "$listing.quantityUnit",
              total: { $sum: "$listing.quantity" },
            },
          },
        ],
      },
    });

    const [platformOverview, filteredFacet] = await Promise.all([
      this.getPlatformOverview(),
      FoodRescueModel.aggregate<{
        statusCounts: Array<{ _id: string; count: number }>;
        deliveredByUnit: Array<{ _id: QuantityUnit; total: number }>;
      }>(pipeline),
    ]);

    const facet = filteredFacet[0] ?? {
      statusCounts: [],
      deliveredByUnit: [],
    };

    let totalMatchingRescues = 0;
    let completedRescues = 0;
    let activeRescues = 0;
    let cancelledRescues = 0;

    for (const row of facet.statusCounts) {
      totalMatchingRescues += row.count;
      if (row._id === "delivered") completedRescues = row.count;
      else if (row._id === "cancelled") cancelledRescues = row.count;
      else if (row._id === "assigned" || row._id === "in_transit") {
        activeRescues += row.count;
      }
    }

    return {
      ...platformOverview,
      filteredReport: {
        totalMatchingRescues,
        completedRescues,
        activeRescues,
        cancelledRescues,
        quantityRescuedByUnit: mapUnitRowsToTotals(facet.deliveredByUnit),
      },
    };
  },

  async getAdminTrends(
    filters: AdminTrendsFilterQuery
  ): Promise<ImpactTrendPoint[]> {
    // Only delivered rescues count as completed impact.
    if (filters.status && filters.status !== "delivered") {
      return [];
    }

    const format = getIntervalDateFormat(filters.interval);
    const pipeline: PipelineStage[] = [
      { $match: { status: "delivered" } },
      {
        $addFields: {
          effectiveDeliveredAt: {
            $ifNull: ["$deliveryOtp.verifiedAt", "$updatedAt"],
          },
        },
      },
    ];

    const dateMatch = buildEffectiveDateRangeMatch(
      "effectiveDeliveredAt",
      filters.startDate,
      filters.endDate
    );
    if (dateMatch) {
      pipeline.push({ $match: dateMatch });
    }

    pipeline.push(...buildAdminListingAndNgoLookupStages(filters, true));

    pipeline.push(
      {
        $group: {
          _id: {
            period: {
              $dateToString: {
                format,
                date: "$effectiveDeliveredAt",
                timezone: "UTC",
              },
            },
            unit: "$listing.quantityUnit",
          },
          rescuesCount: { $sum: 1 },
          totalQuantity: { $sum: "$listing.quantity" },
        },
      },
      {
        $group: {
          _id: "$_id.period",
          completedRescues: { $sum: "$rescuesCount" },
          units: {
            $push: { unit: "$_id.unit", total: "$totalQuantity" },
          },
        },
      },
      { $sort: { _id: 1 } }
    );

    const rows = await FoodRescueModel.aggregate<{
      _id: string;
      completedRescues: number;
      units: Array<{ unit: QuantityUnit; total: number }>;
    }>(pipeline);

    return mapTrendFacetRows(rows);
  },
};
