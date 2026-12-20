import { isDatabaseConnected } from "../../config/database.js";
import { ApiError } from "../../utils/apiError.js";
import { FoodListingModel } from "../listings/listing.model.js";
import type {
  FoodCategory,
  FoodType,
  ListingStatus,
  PaginationMeta,
  QuantityUnit,
} from "../listings/listing.types.js";
import { FoodRescueModel } from "../pickups/pickup.model.js";
import type { RescueStatus } from "../pickups/pickup.types.js";
import type {
  AdminListingFeedItem,
  AdminListingFeedResult,
  AdminRescueFeedItem,
  AdminRescueFeedResult,
} from "./admin-ops.types.js";
import type {
  AdminListingsQuery,
  AdminRescuesQuery,
} from "./admin-ops.validation.js";

export interface AdminOpsRepository {
  findListings(
    query: AdminListingsQuery
  ): Promise<{ listings: AdminListingFeedItem[]; total: number }>;
  findRescues(
    query: AdminRescuesQuery
  ): Promise<{ rescues: AdminRescueFeedItem[]; total: number }>;
}

export interface AdminOpsServiceDependencies {
  checkDatabaseReady?: () => boolean;
  repository?: AdminOpsRepository;
}

function buildPaginationMeta(
  page: number,
  limit: number,
  total: number
): PaginationMeta {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
  };
}

interface AggregatedListingRow {
  _id: unknown;
  donorId: unknown;
  foodName: string;
  category: FoodCategory;
  quantity: number;
  quantityUnit: QuantityUnit;
  foodType: FoodType;
  preparedAt: Date;
  safeUntil: Date;
  pickupAddress: string;
  status: ListingStatus;
  imageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

interface AggregatedRescueRow {
  _id: unknown;
  listingId: unknown;
  offerId: unknown;
  donorId: unknown;
  ngoId: unknown;
  ngoUserId: unknown;
  volunteerId: unknown;
  listingFoodName?: string | null;
  listingQuantity?: number | null;
  listingQuantityUnit?: QuantityUnit | null;
  ngoOrganizationName?: string | null;
  status: RescueStatus;
  assignedAt: Date;
  pickupVerifiedAt?: Date | null;
  deliveredAt?: Date | null;
  cancelledAt?: Date | null;
  cancellationReason?: string | null;
  pickupProofUploaded: boolean;
  deliveryProofUploaded: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const mongoAdminOpsRepository: AdminOpsRepository = {
  async findListings(
    query: AdminListingsQuery
  ): Promise<{ listings: AdminListingFeedItem[]; total: number }> {
    const match: Record<string, unknown> = {};
    if (query.status) {
      match.status = query.status;
    }
    if (query.category) {
      match.category = query.category;
    }
    if (query.foodType) {
      match.foodType = query.foodType;
    }

    const skip = (query.page - 1) * query.limit;

    const [rows, total] = await Promise.all([
      FoodListingModel.aggregate<AggregatedListingRow>([
        { $match: match },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: skip },
        { $limit: query.limit },
        {
          $project: {
            _id: 1,
            donorId: 1,
            foodName: 1,
            category: 1,
            quantity: 1,
            quantityUnit: 1,
            foodType: 1,
            preparedAt: 1,
            safeUntil: 1,
            pickupAddress: 1,
            status: 1,
            imageCount: { $size: { $ifNull: ["$images", []] } },
            createdAt: 1,
            updatedAt: 1,
          },
        },
      ]).exec(),
      FoodListingModel.countDocuments(match).exec(),
    ]);

    return {
      listings: rows.map((row) => ({
        id: String(row._id),
        donorId: String(row.donorId),
        foodName: row.foodName,
        category: row.category,
        quantity: row.quantity,
        quantityUnit: row.quantityUnit,
        foodType: row.foodType,
        preparedAt: new Date(row.preparedAt),
        safeUntil: new Date(row.safeUntil),
        pickupAddress: row.pickupAddress,
        status: row.status,
        imageCount: row.imageCount ?? 0,
        createdAt: new Date(row.createdAt),
        updatedAt: new Date(row.updatedAt),
      })),
      total,
    };
  },

  async findRescues(
    query: AdminRescuesQuery
  ): Promise<{ rescues: AdminRescueFeedItem[]; total: number }> {
    const match: Record<string, unknown> = {};
    if (query.status) {
      match.status = query.status;
    }

    const skip = (query.page - 1) * query.limit;

    const [rows, total] = await Promise.all([
      FoodRescueModel.aggregate<AggregatedRescueRow>([
        { $match: match },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: skip },
        { $limit: query.limit },
        {
          $lookup: {
            from: "food_listings",
            let: { listingId: "$listingId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$_id", "$$listingId"] } } },
              {
                $project: {
                  _id: 0,
                  foodName: 1,
                  quantity: 1,
                  quantityUnit: 1,
                },
              },
            ],
            as: "listingDoc",
          },
        },
        {
          $lookup: {
            from: "ngos",
            let: { ngoId: "$ngoId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$_id", "$$ngoId"] } } },
              {
                $project: {
                  _id: 0,
                  organizationName: 1,
                },
              },
            ],
            as: "ngoDoc",
          },
        },
        {
          $project: {
            _id: 1,
            listingId: 1,
            offerId: 1,
            donorId: 1,
            ngoId: 1,
            ngoUserId: 1,
            volunteerId: 1,
            listingFoodName: {
              $ifNull: [{ $arrayElemAt: ["$listingDoc.foodName", 0] }, null],
            },
            listingQuantity: {
              $ifNull: [{ $arrayElemAt: ["$listingDoc.quantity", 0] }, null],
            },
            listingQuantityUnit: {
              $ifNull: [
                { $arrayElemAt: ["$listingDoc.quantityUnit", 0] },
                null,
              ],
            },
            ngoOrganizationName: {
              $ifNull: [
                { $arrayElemAt: ["$ngoDoc.organizationName", 0] },
                null,
              ],
            },
            status: 1,
            assignedAt: 1,
            pickupVerifiedAt: { $ifNull: ["$pickupOtp.verifiedAt", null] },
            deliveredAt: { $ifNull: ["$deliveryOtp.verifiedAt", null] },
            cancelledAt: { $ifNull: ["$cancelledAt", null] },
            cancellationReason: { $ifNull: ["$cancellationReason", null] },
            pickupProofUploaded: {
              $cond: [
                { $ne: [{ $ifNull: ["$pickupProof.objectKey", null] }, null] },
                true,
                false,
              ],
            },
            deliveryProofUploaded: {
              $cond: [
                {
                  $ne: [{ $ifNull: ["$deliveryProof.objectKey", null] }, null],
                },
                true,
                false,
              ],
            },
            createdAt: 1,
            updatedAt: 1,
          },
        },
      ]).exec(),
      FoodRescueModel.countDocuments(match).exec(),
    ]);

    return {
      rescues: rows.map((row) => ({
        id: String(row._id),
        listingId: String(row.listingId),
        offerId: String(row.offerId),
        donorId: String(row.donorId),
        ngoId: String(row.ngoId),
        ngoUserId: String(row.ngoUserId),
        volunteerId: String(row.volunteerId),
        listingFoodName: row.listingFoodName ?? null,
        listingQuantity: row.listingQuantity ?? null,
        listingQuantityUnit: row.listingQuantityUnit ?? null,
        ngoOrganizationName: row.ngoOrganizationName ?? null,
        status: row.status,
        assignedAt: new Date(row.assignedAt),
        pickupVerifiedAt: row.pickupVerifiedAt
          ? new Date(row.pickupVerifiedAt)
          : null,
        deliveredAt: row.deliveredAt ? new Date(row.deliveredAt) : null,
        cancelledAt: row.cancelledAt ? new Date(row.cancelledAt) : null,
        cancellationReason: row.cancellationReason ?? null,
        pickupProofUploaded: Boolean(row.pickupProofUploaded),
        deliveryProofUploaded: Boolean(row.deliveryProofUploaded),
        createdAt: new Date(row.createdAt),
        updatedAt: new Date(row.updatedAt),
      })),
      total,
    };
  },
};

export function createAdminOpsService(
  deps: AdminOpsServiceDependencies = {}
) {
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const repository = deps.repository ?? mongoAdminOpsRepository;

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
    async listOperationalListings(
      query: AdminListingsQuery
    ): Promise<AdminListingFeedResult> {
      assertDatabaseReady();
      const { listings, total } = await repository.findListings(query);
      return {
        listings,
        pagination: buildPaginationMeta(query.page, query.limit, total),
      };
    },

    async listOperationalRescues(
      query: AdminRescuesQuery
    ): Promise<AdminRescueFeedResult> {
      assertDatabaseReady();
      const { rescues, total } = await repository.findRescues(query);
      return {
        rescues,
        pagination: buildPaginationMeta(query.page, query.limit, total),
      };
    },
  };
}

export type AdminOpsService = ReturnType<typeof createAdminOpsService>;
export const adminOpsService = createAdminOpsService();
