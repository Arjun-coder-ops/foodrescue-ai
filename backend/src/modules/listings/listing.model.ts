import mongoose, {
  Schema,
  type HydratedDocument,
  type Model,
  type Types,
} from "mongoose";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGES_PER_LISTING,
  MAX_IMAGE_SIZE_BYTES,
} from "../uploads/upload.types.js";
import {
  FOOD_CATEGORIES,
  FOOD_TYPES,
  LISTING_STATUSES,
  QUANTITY_UNITS,
  type FoodCategory,
  type FoodListing,
  type FoodType,
  type GeoPoint,
  type ListingImageMetadata,
  type ListingStatus,
  type QuantityUnit,
} from "./listing.types.js";

export interface FoodListingRecord {
  donorId: Types.ObjectId;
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
  status: ListingStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type FoodListingDocument = HydratedDocument<FoodListingRecord>;

const listingImageSchema = new Schema<ListingImageMetadata>(
  {
    objectKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 512,
    },
    contentType: {
      type: String,
      required: true,
      enum: ALLOWED_IMAGE_MIME_TYPES,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
      max: MAX_IMAGE_SIZE_BYTES,
    },
    uploadedAt: {
      type: Date,
      required: true,
    },
  },
  { _id: false }
);

const geoPointSchema = new Schema<GeoPoint>(
  {
    type: {
      type: String,
      enum: ["Point"],
      required: true,
      default: "Point",
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coords: number[]): boolean => {
          if (!Array.isArray(coords) || coords.length !== 2) return false;
          const [lng, lat] = coords;
          return (
            Number.isFinite(lng) &&
            Number.isFinite(lat) &&
            lng >= -180 &&
            lng <= 180 &&
            lat >= -90 &&
            lat <= 90
          );
        },
        message:
          "location.coordinates must be [longitude, latitude] within valid WGS84 ranges",
      },
    },
  },
  { _id: false }
);

const foodListingSchema = new Schema<FoodListingRecord>(
  {
    donorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "donorId is required"],
      index: true,
    },
    foodName: {
      type: String,
      required: [true, "foodName is required"],
      trim: true,
      minlength: [1, "foodName cannot be empty"],
      maxlength: [120, "foodName cannot exceed 120 characters"],
    },
    description: {
      type: String,
      required: false,
      default: null,
      trim: true,
      maxlength: [1000, "description cannot exceed 1000 characters"],
    },
    category: {
      type: String,
      required: true,
      enum: {
        values: FOOD_CATEGORIES,
        message: "Unsupported food category",
      },
    },
    quantity: {
      type: Number,
      required: true,
      min: [0.001, "quantity must be a positive number"],
    },
    quantityUnit: {
      type: String,
      required: true,
      enum: {
        values: QUANTITY_UNITS,
        message: "Unsupported quantityUnit",
      },
    },
    foodType: {
      type: String,
      required: true,
      enum: {
        values: FOOD_TYPES,
        message: "Unsupported foodType",
      },
      default: "unknown",
    },
    preparedAt: {
      type: Date,
      required: [true, "preparedAt is required"],
    },
    safeUntil: {
      type: Date,
      required: [true, "safeUntil is required"],
      index: true,
      validate: {
        validator: function (this: FoodListingRecord, value: Date): boolean {
          if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
            return false;
          }
          if (
            !(this.preparedAt instanceof Date) ||
            Number.isNaN(this.preparedAt.getTime())
          ) {
            return true;
          }
          return value.getTime() > this.preparedAt.getTime();
        },
        message: "safeUntil must be later than preparedAt",
      },
    },
    pickupAddress: {
      type: String,
      required: [true, "pickupAddress is required"],
      trim: true,
      minlength: [3, "pickupAddress is too short"],
      maxlength: [300, "pickupAddress cannot exceed 300 characters"],
    },
    location: {
      type: geoPointSchema,
      required: [true, "location is required"],
    },
    images: {
      type: [listingImageSchema],
      default: [],
      validate: {
        validator: (imgs: ListingImageMetadata[]): boolean =>
          Array.isArray(imgs) && imgs.length <= MAX_IMAGES_PER_LISTING,
        message: `At most ${MAX_IMAGES_PER_LISTING} images are allowed per listing`,
      },
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: LISTING_STATUSES,
        message: "Unsupported listing status",
      },
      default: "available",
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "food_listings",
  }
);

foodListingSchema.index({ location: "2dsphere" });
foodListingSchema.index({ donorId: 1, createdAt: -1 });
foodListingSchema.index({ status: 1, safeUntil: 1 });
foodListingSchema.index({ status: 1, createdAt: -1 });
foodListingSchema.index({ createdAt: -1 });

export function toPublicFoodListing(doc: FoodListingDocument): FoodListing {
  return {
    id: String(doc._id),
    donorId: String(doc.donorId),
    foodName: doc.foodName,
    description: doc.description ?? null,
    category: doc.category,
    quantity: doc.quantity,
    quantityUnit: doc.quantityUnit,
    foodType: doc.foodType,
    preparedAt: doc.preparedAt,
    safeUntil: doc.safeUntil,
    pickupAddress: doc.pickupAddress,
    location: {
      type: "Point",
      coordinates: [doc.location.coordinates[0], doc.location.coordinates[1]],
    },
    images: doc.images.map((img) => ({
      objectKey: img.objectKey,
      contentType: img.contentType,
      size: img.size,
      uploadedAt: img.uploadedAt,
    })),
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const FoodListingModel: Model<FoodListingRecord> =
  (mongoose.models.FoodListing as Model<FoodListingRecord> | undefined) ??
  mongoose.model<FoodListingRecord>("FoodListing", foodListingSchema);
