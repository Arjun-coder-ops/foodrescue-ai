import mongoose from "mongoose";
import { isDatabaseConnected } from "../../config/database.js";
import { ApiError } from "../../utils/apiError.js";
import { UserModel } from "../users/user.model.js";
import type { NgoVerificationStatus } from "../users/user.types.js";
import {
  NgoModel,
  toAdminNgoReviewProfile,
  toPublicNgoProfile,
  type NgoDocument,
} from "./ngo.model.js";
import type {
  AdminNgoReviewProfile,
  EligibleVolunteerSummary,
  NgoAcceptedFoodType,
  NgoProfileVerificationStatus,
  OperatingDay,
  OperatingHours,
  PublicNgoProfile,
} from "./ngo.types.js";
import type {
  AdminListNgosQuery,
  EligibleVolunteersQuery,
  RegisterNgoInput,
  UpdateNgoProfileInput,
  VerifiedNgoDirectoryQuery,
} from "./ngo.validation.js";
import type { GeoPoint, PaginationMeta } from "../listings/listing.types.js";
import {
  defaultNotificationService,
  type NotificationService,
} from "../notifications/notification.service.js";

export interface CreateNgoPersistenceData {
  userId: string;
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
}

export interface NgoRepository {
  createWithUserSync(data: CreateNgoPersistenceData): Promise<PublicNgoProfile>;
  findByUserId(userId: string): Promise<AdminNgoReviewProfile | null>;
  findById(ngoId: string): Promise<AdminNgoReviewProfile | null>;
  updateOwnProfileWithUserSync(params: {
    userId: string;
    updates: UpdateNgoProfileInput;
    resetVerification: boolean;
  }): Promise<PublicNgoProfile | null>;
  resubmitForVerificationWithUserSync(
    userId: string
  ): Promise<PublicNgoProfile | null>;
  findVerifiedDirectory(
    query: VerifiedNgoDirectoryQuery
  ): Promise<{ items: PublicNgoProfile[]; total: number }>;
  findVerifiedById(ngoId: string): Promise<PublicNgoProfile | null>;
  findManyForAdmin(
    query: AdminListNgosQuery
  ): Promise<{ items: AdminNgoReviewProfile[]; total: number }>;
  approveWithUserSync(params: {
    ngoId: string;
    adminUserId: string;
  }): Promise<PublicNgoProfile | null>;
  rejectWithUserSync(params: {
    ngoId: string;
    reason: string;
  }): Promise<PublicNgoProfile | null>;
  findEligibleVolunteers?(
    query: EligibleVolunteersQuery
  ): Promise<{ volunteers: EligibleVolunteerSummary[]; total: number }>;
}

export type EligibleVolunteerFinder = (
  query: EligibleVolunteersQuery
) => Promise<{ volunteers: EligibleVolunteerSummary[]; total: number }>;

export interface NgoServiceDependencies {
  checkDatabaseReady?: () => boolean;
  repository?: NgoRepository;
  notificationService?: NotificationService;
  eligibleVolunteerFinder?: EligibleVolunteerFinder;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const msg = (error as { message?: string }).message ?? "";
  return (
    msg.includes("Transaction numbers are only allowed on a replica set") ||
    msg.includes("transactions are not supported")
  );
}

function isMongoDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  return (error as { code?: unknown }).code === 11000;
}

async function runWithTransactionOrFallback<T>(
  transactionalFn: (session: mongoose.ClientSession) => Promise<T>,
  fallbackFn: () => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => {
      result = await transactionalFn(session);
    });
    return result as T;
  } catch (error: unknown) {
    if (isTransactionUnsupportedError(error)) {
      return fallbackFn();
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

async function syncUserNgoStatus(
  userId: string,
  status: NgoVerificationStatus,
  session?: mongoose.ClientSession
): Promise<void> {
  const updatedUser = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { ngoVerificationStatus: status } },
    { new: true, runValidators: true, ...(session ? { session } : {}) }
  ).exec();

  if (!updatedUser) {
    throw new ApiError(
      404,
      "Associated user account could not be found.",
      "USER_NOT_FOUND"
    );
  }
}

function buildUpdateSetFields(
  updates: UpdateNgoProfileInput,
  resetVerification: boolean
): Record<string, unknown> {
  const setFields: Record<string, unknown> = {};

  if (updates.organizationName !== undefined)
    setFields.organizationName = updates.organizationName;
  if (updates.registrationNumber !== undefined)
    setFields.registrationNumber = updates.registrationNumber;
  if (updates.description !== undefined)
    setFields.description = updates.description;
  if (updates.contactPerson !== undefined)
    setFields.contactPerson = updates.contactPerson;
  if (updates.contactPhone !== undefined)
    setFields.contactPhone = updates.contactPhone;
  if (updates.contactEmail !== undefined)
    setFields.contactEmail = updates.contactEmail;
  if (updates.addressLine !== undefined)
    setFields.addressLine = updates.addressLine;
  if (updates.city !== undefined) setFields.city = updates.city;
  if (updates.district !== undefined) setFields.district = updates.district;
  if (updates.state !== undefined) setFields.state = updates.state;
  if (updates.postalCode !== undefined)
    setFields.postalCode = updates.postalCode;
  if (updates.location !== undefined) setFields.location = updates.location;
  if (updates.acceptedFoodTypes !== undefined)
    setFields.acceptedFoodTypes = updates.acceptedFoodTypes;
  if (updates.maxMealCapacity !== undefined)
    setFields.maxMealCapacity = updates.maxMealCapacity;
  if (updates.operatingHours !== undefined)
    setFields.operatingHours = updates.operatingHours;
  if (updates.operatingDays !== undefined)
    setFields.operatingDays = updates.operatingDays;
  if (updates.isCurrentlyAccepting !== undefined)
    setFields.isCurrentlyAccepting = updates.isCurrentlyAccepting;

  if (resetVerification) {
    setFields.verificationStatus = "pending";
    setFields.verifiedAt = null;
    setFields.verifiedBy = null;
  }

  return setFields;
}

export function stripInternalReviewFields(
  profile: AdminNgoReviewProfile
): PublicNgoProfile {
  return {
    id: profile.id,
    organizationName: profile.organizationName,
    registrationNumber: profile.registrationNumber,
    description: profile.description,
    contactPerson: profile.contactPerson,
    contactPhone: profile.contactPhone,
    contactEmail: profile.contactEmail,
    addressLine: profile.addressLine,
    city: profile.city,
    district: profile.district,
    state: profile.state,
    postalCode: profile.postalCode,
    location: {
      type: "Point",
      coordinates: [
        profile.location.coordinates[0],
        profile.location.coordinates[1],
      ],
    },
    acceptedFoodTypes: [...profile.acceptedFoodTypes],
    maxMealCapacity: profile.maxMealCapacity,
    operatingHours: profile.operatingHours
      ? { open: profile.operatingHours.open, close: profile.operatingHours.close }
      : null,
    operatingDays: [...profile.operatingDays],
    isCurrentlyAccepting: profile.isCurrentlyAccepting,
    verificationStatus: profile.verificationStatus,
    verifiedAt: profile.verifiedAt,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    ...(profile.distanceKm !== undefined
      ? { distanceKm: profile.distanceKm }
      : {}),
  };
}

export function hasCriticalIdentityChanges(
  existing: AdminNgoReviewProfile,
  updates: UpdateNgoProfileInput
): boolean {
  if (
    updates.organizationName !== undefined &&
    updates.organizationName !== existing.organizationName
  ) {
    return true;
  }
  if (
    updates.registrationNumber !== undefined &&
    updates.registrationNumber !== existing.registrationNumber
  ) {
    return true;
  }
  if (
    updates.addressLine !== undefined &&
    updates.addressLine !== existing.addressLine
  ) {
    return true;
  }
  if (updates.city !== undefined && updates.city !== existing.city) {
    return true;
  }
  if (
    updates.district !== undefined &&
    updates.district !== existing.district
  ) {
    return true;
  }
  if (updates.state !== undefined && updates.state !== existing.state) {
    return true;
  }
  if (
    updates.postalCode !== undefined &&
    updates.postalCode !== existing.postalCode
  ) {
    return true;
  }
  if (updates.location !== undefined) {
    const [newLng, newLat] = updates.location.coordinates;
    const [oldLng, oldLat] = existing.location.coordinates;
    if (newLng !== oldLng || newLat !== oldLat) {
      return true;
    }
  }

  return false;
}

function isProfileCompleteForApproval(profile: AdminNgoReviewProfile): boolean {
  return Boolean(
    profile.organizationName?.trim() &&
      profile.contactPerson?.trim() &&
      profile.contactPhone?.trim() &&
      profile.addressLine?.trim() &&
      profile.city?.trim() &&
      profile.district?.trim() &&
      profile.state?.trim() &&
      profile.postalCode?.trim() &&
      Array.isArray(profile.acceptedFoodTypes) &&
      profile.acceptedFoodTypes.length > 0 &&
      Number.isInteger(profile.maxMealCapacity) &&
      profile.maxMealCapacity > 0 &&
      profile.location?.coordinates?.length === 2
  );
}

export async function findEligibleVolunteersInMongo(
  query: EligibleVolunteersQuery
): Promise<{ volunteers: EligibleVolunteerSummary[]; total: number }> {
  const filter = {
    role: "volunteer" as const,
    accountStatus: "active" as const,
  };
  const skip = (query.page - 1) * query.limit;

  const [docs, total] = await Promise.all([
    UserModel.find(filter)
      .select("_id fullName phoneNumber")
      .sort({ fullName: 1, _id: 1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    volunteers: docs.map((doc) => ({
      id: String(doc._id),
      fullName: doc.fullName,
      phoneNumber: doc.phoneNumber ?? null,
    })),
    total,
  };
}

export const mongoNgoRepository: NgoRepository = {
  async createWithUserSync(
    data: CreateNgoPersistenceData
  ): Promise<PublicNgoProfile> {
    const userObjectId = new mongoose.Types.ObjectId(data.userId);

    const createPayload = {
      userId: userObjectId,
      organizationName: data.organizationName,
      registrationNumber: data.registrationNumber,
      description: data.description,
      contactPerson: data.contactPerson,
      contactPhone: data.contactPhone,
      contactEmail: data.contactEmail,
      addressLine: data.addressLine,
      city: data.city,
      district: data.district,
      state: data.state,
      postalCode: data.postalCode,
      location: data.location,
      acceptedFoodTypes: data.acceptedFoodTypes,
      maxMealCapacity: data.maxMealCapacity,
      operatingHours: data.operatingHours,
      operatingDays: data.operatingDays,
      isCurrentlyAccepting: data.isCurrentlyAccepting,
      verificationStatus: "pending" as const,
      verificationNotes: null,
      verifiedAt: null,
      verifiedBy: null,
      rejectedAt: null,
    };

    try {
      return await runWithTransactionOrFallback(
        async (session) => {
          const [createdDoc] = await NgoModel.create([createPayload], {
            session,
          });
          await syncUserNgoStatus(data.userId, "pending", session);
          return toPublicNgoProfile(createdDoc);
        },
        async () => {
          const createdDoc = await NgoModel.create(createPayload);
          try {
            await syncUserNgoStatus(data.userId, "pending");
          } catch (syncError) {
            await NgoModel.findByIdAndDelete(createdDoc._id).exec();
            throw syncError;
          }
          return toPublicNgoProfile(createdDoc);
        }
      );
    } catch (error: unknown) {
      if (isMongoDuplicateKeyError(error)) {
        throw new ApiError(
          409,
          "An NGO profile already exists for this user account.",
          "NGO_PROFILE_ALREADY_EXISTS"
        );
      }
      throw error;
    }
  },

  async findByUserId(userId: string): Promise<AdminNgoReviewProfile | null> {
    const doc = await NgoModel.findOne({
      userId: new mongoose.Types.ObjectId(userId),
    }).exec();
    return doc ? toAdminNgoReviewProfile(doc) : null;
  },

  async findById(ngoId: string): Promise<AdminNgoReviewProfile | null> {
    const doc = await NgoModel.findById(ngoId).exec();
    return doc ? toAdminNgoReviewProfile(doc) : null;
  },

  async updateOwnProfileWithUserSync({
    userId,
    updates,
    resetVerification,
  }): Promise<PublicNgoProfile | null> {
    const setFields = buildUpdateSetFields(updates, resetVerification);
    const userObjectId = new mongoose.Types.ObjectId(userId);

    return runWithTransactionOrFallback(
      async (session) => {
        const updatedDoc = await NgoModel.findOneAndUpdate(
          { userId: userObjectId },
          { $set: setFields },
          { new: true, runValidators: true, session }
        ).exec();

        if (!updatedDoc) return null;

        if (resetVerification) {
          await syncUserNgoStatus(userId, "pending", session);
        }

        return toPublicNgoProfile(updatedDoc);
      },
      async () => {
        const previousDoc = await NgoModel.findOne({
          userId: userObjectId,
        }).exec();
        if (!previousDoc) return null;

        const updatedDoc = await NgoModel.findOneAndUpdate(
          { userId: userObjectId },
          { $set: setFields },
          { new: true, runValidators: true }
        ).exec();

        if (!updatedDoc) return null;

        if (resetVerification) {
          try {
            await syncUserNgoStatus(userId, "pending");
          } catch (syncError) {
            await NgoModel.findByIdAndUpdate(previousDoc._id, {
              $set: {
                verificationStatus: previousDoc.verificationStatus,
                verifiedAt: previousDoc.verifiedAt,
                verifiedBy: previousDoc.verifiedBy,
              },
            }).exec();
            throw syncError;
          }
        }

        return toPublicNgoProfile(updatedDoc);
      }
    );
  },

  async resubmitForVerificationWithUserSync(
    userId: string
  ): Promise<PublicNgoProfile | null> {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const filter = {
      userId: userObjectId,
      verificationStatus: { $in: ["pending", "rejected"] },
    };
    const update = {
      $set: {
        verificationStatus: "pending",
        rejectedAt: null,
        verificationNotes: null,
      },
    };

    return runWithTransactionOrFallback(
      async (session) => {
        const doc = await NgoModel.findOneAndUpdate(filter, update, {
          new: true,
          runValidators: true,
          session,
        }).exec();
        if (!doc) return null;
        await syncUserNgoStatus(userId, "pending", session);
        return toPublicNgoProfile(doc);
      },
      async () => {
        const previousDoc = await NgoModel.findOne(filter).exec();
        if (!previousDoc) return null;

        const doc = await NgoModel.findOneAndUpdate(filter, update, {
          new: true,
          runValidators: true,
        }).exec();
        if (!doc) return null;

        try {
          await syncUserNgoStatus(userId, "pending");
        } catch (syncError) {
          await NgoModel.findByIdAndUpdate(previousDoc._id, {
            $set: {
              verificationStatus: previousDoc.verificationStatus,
              rejectedAt: previousDoc.rejectedAt,
              verificationNotes: previousDoc.verificationNotes,
            },
          }).exec();
          throw syncError;
        }
        return toPublicNgoProfile(doc);
      }
    );
  },

  async findVerifiedDirectory(
    query: VerifiedNgoDirectoryQuery
  ): Promise<{ items: PublicNgoProfile[]; total: number }> {
    const matchFilter: Record<string, unknown> = {
      verificationStatus: "verified",
    };

    if (query.city) {
      matchFilter.city = {
        $regex: new RegExp(`^${escapeRegex(query.city)}$`, "i"),
      };
    }
    if (query.district) {
      matchFilter.district = {
        $regex: new RegExp(`^${escapeRegex(query.district)}$`, "i"),
      };
    }
    if (query.foodType) {
      matchFilter.acceptedFoodTypes = query.foodType;
    }
    if (query.isCurrentlyAccepting !== undefined) {
      matchFilter.isCurrentlyAccepting = query.isCurrentlyAccepting;
    }

    const skip = (query.page - 1) * query.limit;

    if (query.longitude !== undefined && query.latitude !== undefined) {
      const maxDistanceMeters = (query.radiusKm ?? 25) * 1000;

      const [facetResult] = await NgoModel.aggregate<{
        items: Array<NgoDocument & { distanceKm?: number }>;
        totalCount: Array<{ count: number }>;
      }>([
        {
          $geoNear: {
            near: {
              type: "Point",
              coordinates: [query.longitude, query.latitude],
            },
            distanceField: "distanceKm",
            distanceMultiplier: 0.001,
            maxDistance: maxDistanceMeters,
            spherical: true,
            query: matchFilter,
          },
        },
        {
          $facet: {
            items: [{ $skip: skip }, { $limit: query.limit }],
            totalCount: [{ $count: "count" }],
          },
        },
      ]).exec();

      const rawItems = facetResult?.items ?? [];
      const total = facetResult?.totalCount[0]?.count ?? 0;

      return {
        items: rawItems.map((doc) =>
          toPublicNgoProfile(
            doc,
            typeof doc.distanceKm === "number"
              ? Number(doc.distanceKm.toFixed(2))
              : undefined
          )
        ),
        total,
      };
    }

    const [docs, total] = await Promise.all([
      NgoModel.find(matchFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .exec(),
      NgoModel.countDocuments(matchFilter).exec(),
    ]);

    return {
      items: docs.map((doc) => toPublicNgoProfile(doc)),
      total,
    };
  },

  async findVerifiedById(ngoId: string): Promise<PublicNgoProfile | null> {
    const doc = await NgoModel.findOne({
      _id: new mongoose.Types.ObjectId(ngoId),
      verificationStatus: "verified",
    }).exec();

    return doc ? toPublicNgoProfile(doc) : null;
  },

  async findManyForAdmin(
    query: AdminListNgosQuery
  ): Promise<{ items: AdminNgoReviewProfile[]; total: number }> {
    const filter = { verificationStatus: query.status };
    const skip = (query.page - 1) * query.limit;

    const [docs, total] = await Promise.all([
      NgoModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .exec(),
      NgoModel.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map(toAdminNgoReviewProfile),
      total,
    };
  },

  async approveWithUserSync({
    ngoId,
    adminUserId,
  }): Promise<PublicNgoProfile | null> {
    const ngoObjectId = new mongoose.Types.ObjectId(ngoId);
    const adminObjectId = new mongoose.Types.ObjectId(adminUserId);
    const filter = {
      _id: ngoObjectId,
      verificationStatus: "pending" as NgoProfileVerificationStatus,
    };
    const update = {
      $set: {
        verificationStatus: "verified",
        verifiedAt: new Date(),
        verifiedBy: adminObjectId,
        rejectedAt: null,
        verificationNotes: null,
      },
    };

    return runWithTransactionOrFallback(
      async (session) => {
        const doc = await NgoModel.findOneAndUpdate(filter, update, {
          new: true,
          runValidators: true,
          session,
        }).exec();
        if (!doc) return null;
        await syncUserNgoStatus(String(doc.userId), "verified", session);
        return toPublicNgoProfile(doc);
      },
      async () => {
        const previousDoc = await NgoModel.findOne(filter).exec();
        if (!previousDoc) return null;

        const doc = await NgoModel.findOneAndUpdate(filter, update, {
          new: true,
          runValidators: true,
        }).exec();
        if (!doc) return null;

        try {
          await syncUserNgoStatus(String(doc.userId), "verified");
        } catch (syncError) {
          await NgoModel.findByIdAndUpdate(previousDoc._id, {
            $set: {
              verificationStatus: previousDoc.verificationStatus,
              verifiedAt: previousDoc.verifiedAt,
              verifiedBy: previousDoc.verifiedBy,
              rejectedAt: previousDoc.rejectedAt,
              verificationNotes: previousDoc.verificationNotes,
            },
          }).exec();
          throw syncError;
        }
        return toPublicNgoProfile(doc);
      }
    );
  },

  async rejectWithUserSync({
    ngoId,
    reason,
  }): Promise<PublicNgoProfile | null> {
    const ngoObjectId = new mongoose.Types.ObjectId(ngoId);
    const filter = {
      _id: ngoObjectId,
      verificationStatus: { $in: ["pending", "verified"] },
    };
    const update = {
      $set: {
        verificationStatus: "rejected",
        rejectedAt: new Date(),
        verificationNotes: reason,
        verifiedAt: null,
        verifiedBy: null,
      },
    };

    return runWithTransactionOrFallback(
      async (session) => {
        const doc = await NgoModel.findOneAndUpdate(filter, update, {
          new: true,
          runValidators: true,
          session,
        }).exec();
        if (!doc) return null;
        await syncUserNgoStatus(String(doc.userId), "rejected", session);
        return toPublicNgoProfile(doc);
      },
      async () => {
        const previousDoc = await NgoModel.findOne(filter).exec();
        if (!previousDoc) return null;

        const doc = await NgoModel.findOneAndUpdate(filter, update, {
          new: true,
          runValidators: true,
        }).exec();
        if (!doc) return null;

        try {
          await syncUserNgoStatus(String(doc.userId), "rejected");
        } catch (syncError) {
          await NgoModel.findByIdAndUpdate(previousDoc._id, {
            $set: {
              verificationStatus: previousDoc.verificationStatus,
              rejectedAt: previousDoc.rejectedAt,
              verificationNotes: previousDoc.verificationNotes,
              verifiedAt: previousDoc.verifiedAt,
              verifiedBy: previousDoc.verifiedBy,
            },
          }).exec();
          throw syncError;
        }
        return toPublicNgoProfile(doc);
      }
    );
  },

  findEligibleVolunteers: findEligibleVolunteersInMongo,
};

export function createNgoService(deps: NgoServiceDependencies = {}) {
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const repository = deps.repository ?? mongoNgoRepository;
  const notificationService =
    deps.notificationService ?? defaultNotificationService;
  const findEligibleVolunteers: EligibleVolunteerFinder =
    deps.eligibleVolunteerFinder ??
    (repository.findEligibleVolunteers
      ? repository.findEligibleVolunteers.bind(repository)
      : findEligibleVolunteersInMongo);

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
    async registerNgoProfile(params: {
      userId: string;
      input: RegisterNgoInput;
    }): Promise<PublicNgoProfile> {
      assertDatabaseReady();

      const existing = await repository.findByUserId(params.userId);
      if (existing) {
        throw new ApiError(
          409,
          "An NGO profile already exists for this user account.",
          "NGO_PROFILE_ALREADY_EXISTS"
        );
      }

      const { input } = params;
      return repository.createWithUserSync({
        userId: params.userId,
        organizationName: input.organizationName,
        registrationNumber: input.registrationNumber ?? null,
        description: input.description ?? null,
        contactPerson: input.contactPerson,
        contactPhone: input.contactPhone,
        contactEmail: input.contactEmail ?? null,
        addressLine: input.addressLine,
        city: input.city,
        district: input.district,
        state: input.state,
        postalCode: input.postalCode,
        location: input.location,
        acceptedFoodTypes: input.acceptedFoodTypes,
        maxMealCapacity: input.maxMealCapacity,
        operatingHours: input.operatingHours ?? null,
        operatingDays: input.operatingDays,
        isCurrentlyAccepting: input.isCurrentlyAccepting,
      });
    },

    async getMyNgoProfile(userId: string): Promise<PublicNgoProfile> {
      assertDatabaseReady();

      const profile = await repository.findByUserId(userId);
      if (!profile) {
        throw new ApiError(
          404,
          "NGO profile has not been registered for this account.",
          "NGO_PROFILE_NOT_FOUND"
        );
      }

      return stripInternalReviewFields(profile);
    },

    async updateMyNgoProfile(params: {
      userId: string;
      input: UpdateNgoProfileInput;
    }): Promise<PublicNgoProfile> {
      assertDatabaseReady();

      const existing = await repository.findByUserId(params.userId);
      if (!existing) {
        throw new ApiError(
          404,
          "NGO profile has not been registered for this account.",
          "NGO_PROFILE_NOT_FOUND"
        );
      }

      const resetVerification =
        existing.verificationStatus === "verified" &&
        hasCriticalIdentityChanges(existing, params.input);

      const updated = await repository.updateOwnProfileWithUserSync({
        userId: params.userId,
        updates: params.input,
        resetVerification,
      });

      if (!updated) {
        throw new ApiError(
          404,
          "NGO profile has not been registered for this account.",
          "NGO_PROFILE_NOT_FOUND"
        );
      }

      return updated;
    },

    async submitForVerification(userId: string): Promise<PublicNgoProfile> {
      assertDatabaseReady();

      const existing = await repository.findByUserId(userId);
      if (!existing) {
        throw new ApiError(
          404,
          "NGO profile has not been registered for this account.",
          "NGO_PROFILE_NOT_FOUND"
        );
      }

      if (existing.verificationStatus === "verified") {
        throw new ApiError(
          409,
          "Verified NGO profiles do not require resubmission.",
          "NGO_ALREADY_VERIFIED"
        );
      }

      const submitted =
        await repository.resubmitForVerificationWithUserSync(userId);
      if (!submitted) {
        throw new ApiError(
          409,
          "NGO profile could not be submitted in its current state.",
          "INVALID_VERIFICATION_TRANSITION"
        );
      }

      return submitted;
    },

    async listVerifiedNgos(
      query: VerifiedNgoDirectoryQuery
    ): Promise<{ ngos: PublicNgoProfile[]; pagination: PaginationMeta }> {
      assertDatabaseReady();

      const { items, total } = await repository.findVerifiedDirectory(query);
      return {
        ngos: items,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
        },
      };
    },

    async getVerifiedNgoById(ngoId: string): Promise<PublicNgoProfile> {
      assertDatabaseReady();

      const profile = await repository.findVerifiedById(ngoId);
      if (!profile) {
        throw new ApiError(404, "Verified NGO not found.", "NGO_NOT_FOUND");
      }

      return profile;
    },

    async listNgosForAdmin(query: AdminListNgosQuery): Promise<{
      ngos: AdminNgoReviewProfile[];
      pagination: PaginationMeta;
    }> {
      assertDatabaseReady();

      const { items, total } = await repository.findManyForAdmin(query);
      return {
        ngos: items,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
        },
      };
    },

    async getNgoDetailsForAdmin(ngoId: string): Promise<AdminNgoReviewProfile> {
      assertDatabaseReady();

      const profile = await repository.findById(ngoId);
      if (!profile) {
        throw new ApiError(404, "NGO profile not found.", "NGO_NOT_FOUND");
      }

      return profile;
    },

    async approveNgo(params: {
      ngoId: string;
      adminUserId: string;
    }): Promise<PublicNgoProfile> {
      assertDatabaseReady();

      const existing = await repository.findById(params.ngoId);
      if (!existing) {
        throw new ApiError(404, "NGO profile not found.", "NGO_NOT_FOUND");
      }

      if (existing.userId === params.adminUserId) {
        throw new ApiError(
          403,
          "Administrators cannot verify their own NGO profile.",
          "SELF_VERIFICATION_FORBIDDEN"
        );
      }

      if (existing.verificationStatus === "verified") {
        throw new ApiError(
          409,
          "NGO profile is already verified.",
          "INVALID_VERIFICATION_TRANSITION"
        );
      }

      if (existing.verificationStatus === "rejected") {
        throw new ApiError(
          409,
          "Rejected NGO profiles must be resubmitted before approval.",
          "INVALID_VERIFICATION_TRANSITION"
        );
      }

      if (!isProfileCompleteForApproval(existing)) {
        throw new ApiError(
          400,
          "NGO profile is incomplete and cannot be approved.",
          "INCOMPLETE_NGO_PROFILE"
        );
      }

      const approved = await repository.approveWithUserSync(params);
      if (!approved) {
        throw new ApiError(
          409,
          "NGO verification state changed concurrently and could not be approved.",
          "INVALID_VERIFICATION_TRANSITION"
        );
      }

      await notificationService.notifyNgoVerificationApproved({
        ngoUserId: existing.userId,
        ngoId: approved.id,
        organizationName: approved.organizationName,
        verificationMarker: approved.verifiedAt?.toISOString(),
      });

      return approved;
    },

    async rejectNgo(params: {
      ngoId: string;
      adminUserId: string;
      reason: string;
    }): Promise<PublicNgoProfile> {
      assertDatabaseReady();

      const existing = await repository.findById(params.ngoId);
      if (!existing) {
        throw new ApiError(404, "NGO profile not found.", "NGO_NOT_FOUND");
      }

      if (existing.userId === params.adminUserId) {
        throw new ApiError(
          403,
          "Administrators cannot reject their own NGO profile.",
          "SELF_VERIFICATION_FORBIDDEN"
        );
      }

      if (existing.verificationStatus === "rejected") {
        throw new ApiError(
          409,
          "NGO profile is already rejected.",
          "INVALID_VERIFICATION_TRANSITION"
        );
      }

      const rejected = await repository.rejectWithUserSync({
        ngoId: params.ngoId,
        reason: params.reason,
      });

      if (!rejected) {
        throw new ApiError(
          409,
          "NGO verification state changed concurrently and could not be rejected.",
          "INVALID_VERIFICATION_TRANSITION"
        );
      }

      await notificationService.notifyNgoVerificationRejected({
        ngoUserId: existing.userId,
        ngoId: rejected.id,
        organizationName: rejected.organizationName,
        rejectionMarker: rejected.updatedAt.toISOString(),
      });

      return rejected;
    },

    async listEligibleVolunteers(params: {
      ngoUserId: string;
      query: EligibleVolunteersQuery;
    }): Promise<{
      volunteers: EligibleVolunteerSummary[];
      pagination: PaginationMeta;
    }> {
      assertDatabaseReady();

      const ngo = await repository.findByUserId(params.ngoUserId);
      if (!ngo) {
        throw new ApiError(
          404,
          "NGO profile has not been registered yet.",
          "NGO_PROFILE_NOT_FOUND"
        );
      }

      if (ngo.verificationStatus !== "verified") {
        throw new ApiError(
          403,
          "Only verified NGOs can discover eligible volunteers.",
          "NGO_NOT_VERIFIED"
        );
      }

      const { volunteers, total } = await findEligibleVolunteers(params.query);
      const totalPages = total === 0 ? 0 : Math.ceil(total / params.query.limit);

      return {
        volunteers,
        pagination: {
          page: params.query.page,
          limit: params.query.limit,
          total,
          totalPages,
        },
      };
    },
  };
}

export const ngoService = createNgoService();
