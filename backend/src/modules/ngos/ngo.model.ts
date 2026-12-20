import mongoose, {
  Schema,
  type HydratedDocument,
  type Model,
  type Types,
} from "mongoose";
import type { GeoPoint } from "../listings/listing.types.js";
import {
  NGO_ACCEPTED_FOOD_TYPES,
  NGO_PROFILE_VERIFICATION_STATUSES,
  OPERATING_DAYS,
  type AdminNgoReviewProfile,
  type NgoAcceptedFoodType,
  type NgoProfileVerificationStatus,
  type OperatingDay,
  type OperatingHours,
  type PublicNgoProfile,
} from "./ngo.types.js";

export interface NgoRecord {
  userId: Types.ObjectId;
  organizationName: string;
  registrationNumber: string | null;
  description: string | null;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string | null;
  addressLine: string;
  city: string;
  district: string;
  state: string;
  postalCode: string;
  location: GeoPoint;
  acceptedFoodTypes: NgoAcceptedFoodType[];
  maxMealCapacity: number;
  operatingHours: OperatingHours | null;
  operatingDays: OperatingDay[];
  isCurrentlyAccepting: boolean;
  verificationStatus: NgoProfileVerificationStatus;
  verificationNotes: string | null;
  verifiedAt: Date | null;
  verifiedBy: Types.ObjectId | null;
  rejectedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NgoDocument = HydratedDocument<NgoRecord>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s().-]{7,25}$/;
const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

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

const operatingHoursSchema = new Schema<OperatingHours>(
  {
    open: {
      type: String,
      required: true,
      trim: true,
      match: [TIME_24H_REGEX, "operatingHours.open must be HH:mm (24h)"],
    },
    close: {
      type: String,
      required: true,
      trim: true,
      match: [TIME_24H_REGEX, "operatingHours.close must be HH:mm (24h)"],
    },
  },
  { _id: false }
);

const ngoSchema = new Schema<NgoRecord>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "userId is required"],
      unique: true,
    },
    organizationName: {
      type: String,
      required: [true, "organizationName is required"],
      trim: true,
      minlength: [2, "organizationName must be at least 2 characters"],
      maxlength: [150, "organizationName cannot exceed 150 characters"],
    },
    registrationNumber: {
      type: String,
      required: false,
      default: null,
      trim: true,
      maxlength: [100, "registrationNumber cannot exceed 100 characters"],
    },
    description: {
      type: String,
      required: false,
      default: null,
      trim: true,
      maxlength: [1000, "description cannot exceed 1000 characters"],
    },
    contactPerson: {
      type: String,
      required: [true, "contactPerson is required"],
      trim: true,
      minlength: [2, "contactPerson must be at least 2 characters"],
      maxlength: [120, "contactPerson cannot exceed 120 characters"],
    },
    contactPhone: {
      type: String,
      required: [true, "contactPhone is required"],
      trim: true,
      maxlength: [30, "contactPhone cannot exceed 30 characters"],
      match: [PHONE_REGEX, "contactPhone must be a valid phone number"],
    },
    contactEmail: {
      type: String,
      required: false,
      default: null,
      lowercase: true,
      trim: true,
      maxlength: [320, "contactEmail exceeds maximum length"],
      validate: {
        validator: (value: string | null): boolean =>
          value === null || EMAIL_REGEX.test(value),
        message: "contactEmail must be a valid email address",
      },
    },
    addressLine: {
      type: String,
      required: [true, "addressLine is required"],
      trim: true,
      minlength: [3, "addressLine is too short"],
      maxlength: [250, "addressLine cannot exceed 250 characters"],
    },
    city: {
      type: String,
      required: [true, "city is required"],
      trim: true,
      minlength: [2, "city is too short"],
      maxlength: [100, "city cannot exceed 100 characters"],
    },
    district: {
      type: String,
      required: [true, "district is required"],
      trim: true,
      minlength: [2, "district is too short"],
      maxlength: [100, "district cannot exceed 100 characters"],
    },
    state: {
      type: String,
      required: [true, "state is required"],
      trim: true,
      minlength: [2, "state is too short"],
      maxlength: [100, "state cannot exceed 100 characters"],
    },
    postalCode: {
      type: String,
      required: [true, "postalCode is required"],
      trim: true,
      match: [INDIAN_PIN_REGEX, "postalCode must be a valid 6-digit Indian PIN code"],
    },
    location: {
      type: geoPointSchema,
      required: [true, "location is required"],
    },
    acceptedFoodTypes: {
      type: [
        {
          type: String,
          enum: NGO_ACCEPTED_FOOD_TYPES,
        },
      ],
      required: [true, "acceptedFoodTypes is required"],
      validate: {
        validator: (values: NgoAcceptedFoodType[]): boolean =>
          Array.isArray(values) && values.length >= 1,
        message: "acceptedFoodTypes must include at least one food type",
      },
    },
    maxMealCapacity: {
      type: Number,
      required: [true, "maxMealCapacity is required"],
      min: [1, "maxMealCapacity must be at least 1"],
      validate: {
        validator: (val: number): boolean => Number.isInteger(val) && val > 0,
        message: "maxMealCapacity must be a positive integer",
      },
    },
    operatingHours: {
      type: operatingHoursSchema,
      required: false,
      default: null,
    },
    operatingDays: {
      type: [
        {
          type: String,
          enum: OPERATING_DAYS,
        },
      ],
      default: [],
    },
    isCurrentlyAccepting: {
      type: Boolean,
      required: true,
      default: true,
      index: true,
    },
    verificationStatus: {
      type: String,
      required: true,
      enum: NGO_PROFILE_VERIFICATION_STATUSES,
      default: "pending",
    },
    verificationNotes: {
      type: String,
      required: false,
      default: null,
      trim: true,
      maxlength: [1000, "verificationNotes cannot exceed 1000 characters"],
    },
    verifiedAt: {
      type: Date,
      required: false,
      default: null,
    },
    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      default: null,
    },
    rejectedAt: {
      type: Date,
      required: false,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "ngos",
  }
);

ngoSchema.index({ location: "2dsphere" });
ngoSchema.index({ verificationStatus: 1, createdAt: -1 });
ngoSchema.index({
  verificationStatus: 1,
  isCurrentlyAccepting: 1,
  city: 1,
  district: 1,
});

export function toPublicNgoProfile(
  doc: Pick<
    NgoDocument,
    | "_id"
    | "organizationName"
    | "registrationNumber"
    | "description"
    | "contactPerson"
    | "contactPhone"
    | "contactEmail"
    | "addressLine"
    | "city"
    | "district"
    | "state"
    | "postalCode"
    | "location"
    | "acceptedFoodTypes"
    | "maxMealCapacity"
    | "operatingHours"
    | "operatingDays"
    | "isCurrentlyAccepting"
    | "verificationStatus"
    | "verifiedAt"
    | "createdAt"
    | "updatedAt"
  >,
  distanceKm?: number
): PublicNgoProfile {
  return {
    id: String(doc._id),
    organizationName: doc.organizationName,
    registrationNumber: doc.registrationNumber ?? null,
    description: doc.description ?? null,
    contactPerson: doc.contactPerson,
    contactPhone: doc.contactPhone,
    contactEmail: doc.contactEmail ?? null,
    addressLine: doc.addressLine,
    city: doc.city,
    district: doc.district,
    state: doc.state,
    postalCode: doc.postalCode,
    location: {
      type: "Point",
      coordinates: [doc.location.coordinates[0], doc.location.coordinates[1]],
    },
    acceptedFoodTypes: [...doc.acceptedFoodTypes],
    maxMealCapacity: doc.maxMealCapacity,
    operatingHours: doc.operatingHours
      ? { open: doc.operatingHours.open, close: doc.operatingHours.close }
      : null,
    operatingDays: [...(doc.operatingDays ?? [])],
    isCurrentlyAccepting: doc.isCurrentlyAccepting,
    verificationStatus: doc.verificationStatus,
    verifiedAt: doc.verifiedAt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    ...(distanceKm !== undefined ? { distanceKm } : {}),
  };
}

export function toAdminNgoReviewProfile(
  doc: NgoDocument
): AdminNgoReviewProfile {
  return {
    ...toPublicNgoProfile(doc),
    userId: String(doc.userId),
    verificationNotes: doc.verificationNotes ?? null,
    verifiedBy: doc.verifiedBy ? String(doc.verifiedBy) : null,
    rejectedAt: doc.rejectedAt ?? null,
  };
}

export const NgoModel: Model<NgoRecord> =
  (mongoose.models.Ngo as Model<NgoRecord> | undefined) ??
  mongoose.model<NgoRecord>("Ngo", ngoSchema);
