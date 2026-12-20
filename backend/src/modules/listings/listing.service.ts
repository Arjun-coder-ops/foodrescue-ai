import mongoose from "mongoose";
import { isDatabaseConnected } from "../../config/database.js";
import { ApiError } from "../../utils/apiError.js";
import {
  assertOwnedFoodListingObjectKey,
  defaultObjectStorageService,
  type ObjectStorageService,
} from "../uploads/s3.service.js";
import type { PresignedDownloadItem } from "../uploads/upload.types.js";
import { FoodListingModel, toPublicFoodListing } from "./listing.model.js";
import type {
  FoodCategory,
  FoodListing,
  FoodType,
  GeoPoint,
  ListingImageMetadata,
  ListingStatus,
  PaginationMeta,
  QuantityUnit,
} from "./listing.types.js";
import type {
  CreateListingInput,
  ListMyListingsQuery,
  UpdateListingInput,
} from "./listing.validation.js";

export interface CreateListingPersistenceData {
  donorId: string;
  foodName: string;
  description: string | null;
  category: FoodCategory;
  quantity: number;
  quantityUnit: QuantityUnit;
  foodType: FoodType;
  preparedAt: Date;
  safeUntil: Date;
  pickupAddress: string;
  location: GeoPoint;
  images: ListingImageMetadata[];
}

export interface UpdateListingPersistenceData {
  foodName?: string;
  description?: string | null;
  category?: FoodCategory;
  quantity?: number;
  quantityUnit?: QuantityUnit;
  foodType?: FoodType;
  preparedAt?: Date;
  safeUntil?: Date;
  pickupAddress?: string;
  location?: GeoPoint;
  images?: ListingImageMetadata[];
}

export interface ListingRepository {
  create(data: CreateListingPersistenceData): Promise<FoodListing>;
  findManyByDonor(params: {
    donorId: string;
    status?: ListingStatus;
    page: number;
    limit: number;
  }): Promise<{ items: FoodListing[]; total: number }>;
  findByIdAndDonor(params: {
    listingId: string;
    donorId: string;
  }): Promise<FoodListing | null>;
  updateByIdAndDonor(params: {
    listingId: string;
    donorId: string;
    updates: UpdateListingPersistenceData;
  }): Promise<FoodListing | null>;
  cancelByIdAndDonor(params: {
    listingId: string;
    donorId: string;
  }): Promise<FoodListing | null>;
}

export interface ListingServiceDependencies {
  checkDatabaseReady?: () => boolean;
  repository?: ListingRepository;
  storageService?: ObjectStorageService;
}

const NON_EDITABLE_STATUSES: readonly ListingStatus[] = [
  "cancelled",
  "collected",
  "expired",
];

export const mongoListingRepository: ListingRepository = {
  async create(data: CreateListingPersistenceData): Promise<FoodListing> {
    const doc = await FoodListingModel.create({
      donorId: new mongoose.Types.ObjectId(data.donorId),
      foodName: data.foodName,
      description: data.description,
      category: data.category,
      quantity: data.quantity,
      quantityUnit: data.quantityUnit,
      foodType: data.foodType,
      preparedAt: data.preparedAt,
      safeUntil: data.safeUntil,
      pickupAddress: data.pickupAddress,
      location: data.location,
      images: data.images,
      status: "available",
    });

    return toPublicFoodListing(doc);
  },

  async findManyByDonor({
    donorId,
    status,
    page,
    limit,
  }): Promise<{ items: FoodListing[]; total: number }> {
    const filter: Record<string, unknown> = {
      donorId: new mongoose.Types.ObjectId(donorId),
    };
    if (status) {
      filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [docs, total] = await Promise.all([
      FoodListingModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      FoodListingModel.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map(toPublicFoodListing),
      total,
    };
  },

  async findByIdAndDonor({
    listingId,
    donorId,
  }): Promise<FoodListing | null> {
    const doc = await FoodListingModel.findOne({
      _id: new mongoose.Types.ObjectId(listingId),
      donorId: new mongoose.Types.ObjectId(donorId),
    }).exec();

    return doc ? toPublicFoodListing(doc) : null;
  },

  async updateByIdAndDonor({
    listingId,
    donorId,
    updates,
  }): Promise<FoodListing | null> {
    const setFields: Record<string, unknown> = {};
    if (updates.foodName !== undefined) setFields.foodName = updates.foodName;
    if (updates.description !== undefined)
      setFields.description = updates.description;
    if (updates.category !== undefined) setFields.category = updates.category;
    if (updates.quantity !== undefined) setFields.quantity = updates.quantity;
    if (updates.quantityUnit !== undefined)
      setFields.quantityUnit = updates.quantityUnit;
    if (updates.foodType !== undefined) setFields.foodType = updates.foodType;
    if (updates.preparedAt !== undefined)
      setFields.preparedAt = updates.preparedAt;
    if (updates.safeUntil !== undefined) setFields.safeUntil = updates.safeUntil;
    if (updates.pickupAddress !== undefined)
      setFields.pickupAddress = updates.pickupAddress;
    if (updates.location !== undefined) setFields.location = updates.location;
    if (updates.images !== undefined) setFields.images = updates.images;

    const doc = await FoodListingModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(listingId),
        donorId: new mongoose.Types.ObjectId(donorId),
        status: { $nin: NON_EDITABLE_STATUSES },
      },
      { $set: setFields },
      { new: true, runValidators: true }
    ).exec();

    return doc ? toPublicFoodListing(doc) : null;
  },

  async cancelByIdAndDonor({
    listingId,
    donorId,
  }): Promise<FoodListing | null> {
    const doc = await FoodListingModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(listingId),
        donorId: new mongoose.Types.ObjectId(donorId),
        status: { $in: ["available", "reserved"] },
      },
      { $set: { status: "cancelled" } },
      { new: true, runValidators: true }
    ).exec();

    return doc ? toPublicFoodListing(doc) : null;
  },
};

export function createListingService(deps: ListingServiceDependencies = {}) {
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const repository = deps.repository ?? mongoListingRepository;
  const storageService = deps.storageService ?? defaultObjectStorageService;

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
    async createListing(params: {
      donorId: string;
      cognitoSub: string;
      input: CreateListingInput;
    }): Promise<FoodListing> {
      assertDatabaseReady();

      const { donorId, cognitoSub, input } = params;

      const verifiedImages: ListingImageMetadata[] = [];
      for (const objectKey of input.imageObjectKeys) {
        const verified = await storageService.verifyDonorImageObject({
          cognitoSub,
          objectKey,
        });
        verifiedImages.push(verified);
      }

      return repository.create({
        donorId,
        foodName: input.foodName,
        description: input.description ?? null,
        category: input.category,
        quantity: input.quantity,
        quantityUnit: input.quantityUnit,
        foodType: input.foodType,
        preparedAt: input.preparedAt,
        safeUntil: input.safeUntil,
        pickupAddress: input.pickupAddress,
        location: input.location,
        images: verifiedImages,
      });
    },

    async listMyListings(params: {
      donorId: string;
      query: ListMyListingsQuery;
    }): Promise<{ listings: FoodListing[]; pagination: PaginationMeta }> {
      assertDatabaseReady();

      const { donorId, query } = params;
      const { items, total } = await repository.findManyByDonor({
        donorId,
        status: query.status,
        page: query.page,
        limit: query.limit,
      });

      return {
        listings: items,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
        },
      };
    },

    async getMyListingById(params: {
      donorId: string;
      listingId: string;
    }): Promise<FoodListing> {
      assertDatabaseReady();

      const listing = await repository.findByIdAndDonor(params);
      if (!listing) {
        throw new ApiError(404, "Food listing not found.", "LISTING_NOT_FOUND");
      }

      return listing;
    },

    async getMyListingImageUrls(params: {
      donorId: string;
      listingId: string;
    }): Promise<{ listingId: string; images: PresignedDownloadItem[] }> {
      assertDatabaseReady();

      const listing = await repository.findByIdAndDonor(params);
      if (!listing) {
        throw new ApiError(404, "Food listing not found.", "LISTING_NOT_FOUND");
      }

      const images = await Promise.all(
        listing.images.map(async (img) => {
          const signed = await storageService.createPresignedReadUrl(
            img.objectKey
          );
          return {
            objectKey: img.objectKey,
            contentType: img.contentType,
            size: img.size,
            uploadedAt: img.uploadedAt,
            url: signed.url,
            expiresIn: signed.expiresIn,
          };
        })
      );

      return {
        listingId: listing.id,
        images,
      };
    },

    async updateMyListing(params: {
      donorId: string;
      cognitoSub: string;
      listingId: string;
      input: UpdateListingInput;
    }): Promise<FoodListing> {
      assertDatabaseReady();

      const { donorId, cognitoSub, listingId, input } = params;
      const existing = await repository.findByIdAndDonor({
        listingId,
        donorId,
      });

      if (!existing) {
        throw new ApiError(404, "Food listing not found.", "LISTING_NOT_FOUND");
      }

      if (NON_EDITABLE_STATUSES.includes(existing.status)) {
        throw new ApiError(
          409,
          `Cannot edit a listing with status '${existing.status}'.`,
          "LISTING_NOT_EDITABLE"
        );
      }

      const effectivePreparedAt = input.preparedAt ?? existing.preparedAt;
      const effectiveSafeUntil = input.safeUntil ?? existing.safeUntil;

      if (effectiveSafeUntil.getTime() <= effectivePreparedAt.getTime()) {
        throw new ApiError(
          400,
          "safeUntil must be later than preparedAt.",
          "VALIDATION_ERROR"
        );
      }

      if (
        input.safeUntil !== undefined &&
        effectiveSafeUntil.getTime() <= Date.now()
      ) {
        throw new ApiError(
          400,
          "safeUntil cannot be in the past.",
          "VALIDATION_ERROR"
        );
      }

      let nextImages: ListingImageMetadata[] | undefined;
      if (input.imageObjectKeys !== undefined) {
        const existingByKey = new Map(
          existing.images.map((img) => [img.objectKey, img])
        );
        nextImages = [];

        for (const objectKey of input.imageObjectKeys) {
          assertOwnedFoodListingObjectKey(objectKey, cognitoSub);
          const retained = existingByKey.get(objectKey);
          if (retained) {
            nextImages.push(retained);
          } else {
            const verified = await storageService.verifyDonorImageObject({
              cognitoSub,
              objectKey,
            });
            nextImages.push(verified);
          }
        }
      }

      const updated = await repository.updateByIdAndDonor({
        listingId,
        donorId,
        updates: {
          foodName: input.foodName,
          description: input.description,
          category: input.category,
          quantity: input.quantity,
          quantityUnit: input.quantityUnit,
          foodType: input.foodType,
          preparedAt: input.preparedAt,
          safeUntil: input.safeUntil,
          pickupAddress: input.pickupAddress,
          location: input.location,
          images: nextImages,
        },
      });

      if (!updated) {
        throw new ApiError(
          409,
          "Listing could not be updated in its current state.",
          "LISTING_NOT_EDITABLE"
        );
      }

      return updated;
    },

    async cancelMyListing(params: {
      donorId: string;
      listingId: string;
    }): Promise<FoodListing> {
      assertDatabaseReady();

      const { donorId, listingId } = params;
      const existing = await repository.findByIdAndDonor({
        listingId,
        donorId,
      });

      if (!existing) {
        throw new ApiError(404, "Food listing not found.", "LISTING_NOT_FOUND");
      }

      if (existing.status === "collected") {
        throw new ApiError(
          409,
          "Collected listings cannot be cancelled.",
          "INVALID_STATUS_TRANSITION"
        );
      }
      if (existing.status === "cancelled") {
        throw new ApiError(
          409,
          "Listing is already cancelled.",
          "INVALID_STATUS_TRANSITION"
        );
      }
      if (existing.status === "expired") {
        throw new ApiError(
          409,
          "Expired listings cannot be cancelled.",
          "INVALID_STATUS_TRANSITION"
        );
      }

      const cancelled = await repository.cancelByIdAndDonor({
        listingId,
        donorId,
      });

      if (!cancelled) {
        throw new ApiError(
          409,
          "Listing cannot be cancelled in its current state.",
          "INVALID_STATUS_TRANSITION"
        );
      }

      return cancelled;
    },
  };
}

export const listingService = createListingService();
