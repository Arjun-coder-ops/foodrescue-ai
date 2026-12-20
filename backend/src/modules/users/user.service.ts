import { isDatabaseConnected } from "../../config/database.js";
import { ApiError } from "../../utils/apiError.js";
import type { VerifiedCognitoIdentity } from "../auth/auth.types.js";
import { UserModel, toPublicUserProfile } from "./user.model.js";
import type { UpdateMyProfileInput, UserProfile } from "./user.types.js";

export interface UserRepository {
  upsertFromCognitoIdentity(
    identity: VerifiedCognitoIdentity
  ): Promise<UserProfile>;
  findByCognitoSub(cognitoSub: string): Promise<UserProfile | null>;
  updateProfileBySub(
    cognitoSub: string,
    updates: UpdateMyProfileInput
  ): Promise<UserProfile | null>;
}

export interface UserServiceDependencies {
  checkDatabaseReady?: () => boolean;
  repository?: UserRepository;
}

function deriveDefaultFullName(identity: VerifiedCognitoIdentity): string {
  if (identity.fullName) {
    return identity.fullName;
  }
  if (identity.email) {
    const localPart = identity.email.split("@")[0]?.trim();
    if (localPart) return localPart;
  }
  if (identity.username) {
    return identity.username;
  }
  return "FoodRescue User";
}

export const mongoUserRepository: UserRepository = {
  async upsertFromCognitoIdentity(
    identity: VerifiedCognitoIdentity
  ): Promise<UserProfile> {
    const setFields: Record<string, unknown> = {};
    const setOnInsertFields: Record<string, unknown> = {
      cognitoSub: identity.cognitoSub,
      role: "donor",
      accountStatus: "active",
      ngoVerificationStatus: "not_applicable",
    };

    if (identity.email) {
      setFields.email = identity.email.toLowerCase().trim();
    } else {
      setOnInsertFields.email = null;
    }

    if (identity.fullName) {
      setFields.fullName = identity.fullName.trim();
    } else {
      setOnInsertFields.fullName = deriveDefaultFullName(identity);
    }

    const updateDoc: Record<string, unknown> = {
      $setOnInsert: setOnInsertFields,
    };
    if (Object.keys(setFields).length > 0) {
      updateDoc.$set = setFields;
    }

    const doc = await UserModel.findOneAndUpdate(
      { cognitoSub: identity.cognitoSub },
      updateDoc,
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).exec();

    if (!doc) {
      throw new ApiError(
        500,
        "Failed to synchronize user profile.",
        "USER_SYNC_FAILED"
      );
    }

    return toPublicUserProfile(doc);
  },

  async findByCognitoSub(cognitoSub: string): Promise<UserProfile | null> {
    const doc = await UserModel.findOne({ cognitoSub }).exec();
    return doc ? toPublicUserProfile(doc) : null;
  },

  async updateProfileBySub(
    cognitoSub: string,
    updates: UpdateMyProfileInput
  ): Promise<UserProfile | null> {
    const sanitizedUpdates: Record<string, unknown> = {};
    if (updates.fullName !== undefined) {
      sanitizedUpdates.fullName = updates.fullName.trim();
    }
    if (updates.phoneNumber !== undefined) {
      sanitizedUpdates.phoneNumber =
        updates.phoneNumber === null ? null : updates.phoneNumber.trim();
    }

    const doc = await UserModel.findOneAndUpdate(
      { cognitoSub },
      { $set: sanitizedUpdates },
      {
        new: true,
        runValidators: true,
      }
    ).exec();

    return doc ? toPublicUserProfile(doc) : null;
  },
};

export function createUserService(deps: UserServiceDependencies = {}) {
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const repository = deps.repository ?? mongoUserRepository;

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
    async syncUserFromCognito(
      identity: VerifiedCognitoIdentity
    ): Promise<UserProfile> {
      assertDatabaseReady();

      const profile = await repository.upsertFromCognitoIdentity(identity);

      if (profile.accountStatus === "suspended") {
        throw new ApiError(
          403,
          "Account is suspended. Contact platform administration.",
          "ACCOUNT_SUSPENDED"
        );
      }

      return profile;
    },

    async getProfileBySub(cognitoSub: string): Promise<UserProfile> {
      assertDatabaseReady();

      const profile = await repository.findByCognitoSub(cognitoSub);
      if (!profile) {
        throw new ApiError(
          403,
          "User profile is not synchronized. Call /api/v1/auth/me first.",
          "USER_PROFILE_NOT_FOUND"
        );
      }

      if (profile.accountStatus === "suspended") {
        throw new ApiError(
          403,
          "Account is suspended. Contact platform administration.",
          "ACCOUNT_SUSPENDED"
        );
      }

      return profile;
    },

    async updateMyProfile(
      cognitoSub: string,
      updates: UpdateMyProfileInput
    ): Promise<UserProfile> {
      assertDatabaseReady();

      const existing = await repository.findByCognitoSub(cognitoSub);
      if (!existing) {
        throw new ApiError(
          403,
          "User profile is not synchronized. Call /api/v1/auth/me first.",
          "USER_PROFILE_NOT_FOUND"
        );
      }

      if (existing.accountStatus === "suspended") {
        throw new ApiError(
          403,
          "Account is suspended. Contact platform administration.",
          "ACCOUNT_SUSPENDED"
        );
      }

      const updated = await repository.updateProfileBySub(cognitoSub, updates);
      if (!updated) {
        throw new ApiError(
          404,
          "User profile not found.",
          "USER_PROFILE_NOT_FOUND"
        );
      }

      return updated;
    },
  };
}

export const userService = createUserService();
