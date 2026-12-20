import mongoose, {
  Schema,
  type HydratedDocument,
  type Model,
  type Types,
} from "mongoose";
import {
  OFFER_STATUSES,
  type FoodOffer,
  type MatchReasons,
  type OfferStatus,
} from "./matching.types.js";

export interface FoodOfferRecord {
  listingId: Types.ObjectId;
  ngoId: Types.ObjectId;
  donorId: Types.ObjectId;
  rank: number;
  matchScore: number;
  matchReasons: MatchReasons;
  distanceKm: number;
  estimatedTravelMinutes: number | null;
  status: OfferStatus;
  offeredAt: Date | null;
  respondedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type FoodOfferDocument = HydratedDocument<FoodOfferRecord>;

const matchReasonsSchema = new Schema<MatchReasons>(
  {
    distanceKm: { type: Number, required: true, min: 0 },
    foodCompatibility: { type: String, required: true, trim: true },
    capacityFit: { type: String, required: true, trim: true },
    remainingSafeMinutes: { type: Number, required: true, min: 0 },
    heuristicNote: { type: String, required: true, trim: true },
    breakdown: {
      proximityScore: { type: Number, required: true, min: 0, max: 40 },
      capacityScore: { type: Number, required: true, min: 0, max: 30 },
      safeWindowScore: { type: Number, required: true, min: 0, max: 20 },
      availabilityScore: { type: Number, required: true, min: 0, max: 10 },
    },
  },
  { _id: false }
);

const foodOfferSchema = new Schema<FoodOfferRecord>(
  {
    listingId: {
      type: Schema.Types.ObjectId,
      ref: "FoodListing",
      required: true,
    },
    ngoId: {
      type: Schema.Types.ObjectId,
      ref: "Ngo",
      required: true,
    },
    donorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    rank: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: (val: number): boolean => Number.isInteger(val) && val >= 1,
        message: "rank must be a positive integer",
      },
    },
    matchScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    matchReasons: {
      type: matchReasonsSchema,
      required: true,
    },
    distanceKm: {
      type: Number,
      required: true,
      min: 0,
    },
    estimatedTravelMinutes: {
      type: Number,
      required: false,
      default: null,
    },
    status: {
      type: String,
      required: true,
      enum: OFFER_STATUSES,
      default: "queued",
    },
    offeredAt: {
      type: Date,
      required: false,
      default: null,
    },
    respondedAt: {
      type: Date,
      required: false,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: false,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "food_offers",
  }
);

foodOfferSchema.index({ listingId: 1, rank: 1 });
foodOfferSchema.index({ ngoId: 1, status: 1 });
foodOfferSchema.index({ status: 1, expiresAt: 1 });
foodOfferSchema.index(
  { listingId: 1, ngoId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "pending" },
  }
);
foodOfferSchema.index(
  { listingId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "pending" },
  }
);

export function toPublicFoodOffer(doc: FoodOfferDocument): FoodOffer {
  return {
    id: String(doc._id),
    listingId: String(doc.listingId),
    ngoId: String(doc.ngoId),
    donorId: String(doc.donorId),
    rank: doc.rank,
    matchScore: doc.matchScore,
    matchReasons: {
      distanceKm: doc.matchReasons.distanceKm,
      foodCompatibility: doc.matchReasons.foodCompatibility,
      capacityFit: doc.matchReasons.capacityFit,
      remainingSafeMinutes: doc.matchReasons.remainingSafeMinutes,
      heuristicNote: doc.matchReasons.heuristicNote,
      breakdown: {
        proximityScore: doc.matchReasons.breakdown.proximityScore,
        capacityScore: doc.matchReasons.breakdown.capacityScore,
        safeWindowScore: doc.matchReasons.breakdown.safeWindowScore,
        availabilityScore: doc.matchReasons.breakdown.availabilityScore,
      },
    },
    distanceKm: doc.distanceKm,
    estimatedTravelMinutes: doc.estimatedTravelMinutes ?? null,
    status: doc.status,
    offeredAt: doc.offeredAt ?? null,
    respondedAt: doc.respondedAt ?? null,
    expiresAt: doc.expiresAt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const FoodOfferModel: Model<FoodOfferRecord> =
  (mongoose.models.FoodOffer as Model<FoodOfferRecord> | undefined) ??
  mongoose.model<FoodOfferRecord>("FoodOffer", foodOfferSchema);
