import mongoose, { Schema, type HydratedDocument, type Model } from "mongoose";
import {
  ACCOUNT_STATUSES,
  NGO_VERIFICATION_STATUSES,
  USER_ROLES,
  type AccountStatus,
  type NgoVerificationStatus,
  type UserProfile,
  type UserRole,
} from "./user.types.js";

export interface UserRecord {
  cognitoSub: string;
  email: string | null;
  fullName: string;
  phoneNumber: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  ngoVerificationStatus: NgoVerificationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<UserRecord>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new Schema<UserRecord>(
  {
    cognitoSub: {
      type: String,
      required: [true, "cognitoSub is required"],
      unique: true,
      index: true,
      trim: true,
      immutable: true,
      minlength: [1, "cognitoSub cannot be empty"],
      maxlength: [128, "cognitoSub exceeds maximum length"],
    },
    email: {
      type: String,
      required: false,
      default: null,
      lowercase: true,
      trim: true,
      index: true,
      maxlength: [320, "email exceeds maximum length"],
      validate: {
        validator: (value: string | null): boolean =>
          value === null || EMAIL_REGEX.test(value),
        message: "email must be a valid email address",
      },
    },
    fullName: {
      type: String,
      required: [true, "fullName is required"],
      trim: true,
      minlength: [1, "fullName cannot be empty"],
      maxlength: [120, "fullName cannot exceed 120 characters"],
    },
    phoneNumber: {
      type: String,
      required: false,
      default: null,
      trim: true,
      maxlength: [30, "phoneNumber cannot exceed 30 characters"],
    },
    role: {
      type: String,
      required: true,
      enum: {
        values: USER_ROLES,
        message: "Unsupported user role",
      },
      default: "donor",
      index: true,
    },
    accountStatus: {
      type: String,
      required: true,
      enum: {
        values: ACCOUNT_STATUSES,
        message: "Unsupported account status",
      },
      default: "active",
      index: true,
    },
    ngoVerificationStatus: {
      type: String,
      required: true,
      enum: {
        values: NGO_VERIFICATION_STATUSES,
        message: "Unsupported NGO verification status",
      },
      default: "not_applicable",
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "users",
  }
);

userSchema.index({ role: 1, accountStatus: 1, fullName: 1 });

export function toPublicUserProfile(
  doc: Pick<
    UserDocument,
    | "_id"
    | "cognitoSub"
    | "email"
    | "fullName"
    | "phoneNumber"
    | "role"
    | "accountStatus"
    | "ngoVerificationStatus"
    | "createdAt"
    | "updatedAt"
  >
): UserProfile {
  return {
    id: String(doc._id),
    cognitoSub: doc.cognitoSub,
    email: doc.email ?? null,
    fullName: doc.fullName,
    phoneNumber: doc.phoneNumber ?? null,
    role: doc.role,
    accountStatus: doc.accountStatus,
    ngoVerificationStatus: doc.ngoVerificationStatus,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const UserModel: Model<UserRecord> =
  (mongoose.models.User as Model<UserRecord> | undefined) ??
  mongoose.model<UserRecord>("User", userSchema);
