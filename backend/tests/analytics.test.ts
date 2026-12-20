import assert from "node:assert/strict";
import http from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import {
  createEmptyQuantityTotals,
  formatUtcDateToPeriod,
  roundMetricValue,
  type AnalyticsRepository,
} from "../src/modules/analytics/analytics.repository.js";
import type {
  AdminAnalyticsFilterQuery,
  AdminOverviewAnalytics,
  AdminTrendsFilterQuery,
  DonorAnalyticsQuery,
  DonorAnalyticsReport,
  ImpactTrendPoint,
  NgoAnalyticsQuery,
  NgoAnalyticsReport,
  PlatformOverviewAnalytics,
  QuantityTotalsByUnit,
  TrendFilterQuery,
  VolunteerAnalyticsQuery,
  VolunteerAnalyticsReport,
} from "../src/modules/analytics/analytics.types.js";
import type {
  CognitoTokenVerifier,
  VerifiedCognitoIdentity,
} from "../src/modules/auth/auth.types.js";
import type { FoodListing } from "../src/modules/listings/listing.types.js";
import type { FoodOffer } from "../src/modules/matching/matching.types.js";
import {
  stripInternalReviewFields,
  type NgoRepository,
} from "../src/modules/ngos/ngo.service.js";
import type { AdminNgoReviewProfile } from "../src/modules/ngos/ngo.types.js";
import type { InternalFoodRescue } from "../src/modules/pickups/pickup.types.js";
import type { UserRepository } from "../src/modules/users/user.service.js";
import type {
  UpdateMyProfileInput,
  UserProfile,
} from "../src/modules/users/user.types.js";
import { ApiError } from "../src/utils/apiError.js";

function createMemoryUserRepo(): UserRepository & {
  seed(u: UserProfile): void;
  clear(): void;
  listAll(): UserProfile[];
} {
  const bySub = new Map<string, UserProfile>();
  return {
    seed(u) {
      bySub.set(u.cognitoSub, { ...u });
    },
    clear() {
      bySub.clear();
    },
    listAll() {
      return Array.from(bySub.values());
    },
    async upsertFromCognitoIdentity() {
      throw new Error("Unused");
    },
    async findByCognitoSub(sub) {
      const found = bySub.get(sub);
      return found ? { ...found } : null;
    },
    async updateProfileBySub(sub: string, updates: UpdateMyProfileInput) {
      const found = bySub.get(sub);
      if (!found) return null;
      const updated = { ...found, ...updates, updatedAt: new Date() };
      bySub.set(sub, updated);
      return { ...updated };
    },
  };
}

function createMemoryNgoRepo(): NgoRepository & {
  seed(ngo: AdminNgoReviewProfile): void;
  clear(): void;
  listAll(): AdminNgoReviewProfile[];
} {
  const map = new Map<string, AdminNgoReviewProfile>();
  return {
    seed(ngo) {
      map.set(ngo.id, { ...ngo });
    },
    clear() {
      map.clear();
    },
    listAll() {
      return Array.from(map.values());
    },
    async create() {
      throw new Error("Unused");
    },
    async findById(id) {
      return map.get(id) ?? null;
    },
    async findByUserId(userId) {
      for (const ngo of map.values()) {
        if (ngo.userId === userId) return stripInternalReviewFields(ngo);
      }
      return null;
    },
    async findAdminReviewById() {
      return null;
    },
    async updateOwnProfile() {
      return null;
    },
    async resubmitProfile() {
      return null;
    },
    async listVerified() {
      return { items: [], total: 0 };
    },
    async listForAdmin() {
      return { items: [], total: 0 };
    },
    async approveByAdmin() {
      return null;
    },
    async rejectByAdmin() {
      return null;
    },
  };
}

interface AnalyticsTestStore {
  users: UserProfile[];
  ngos: AdminNgoReviewProfile[];
  listings: FoodListing[];
  offers: FoodOffer[];
  rescues: InternalFoodRescue[];
}

function createInMemoryAnalyticsRepository(
  store: AnalyticsTestStore
): AnalyticsRepository {
  function getEffectiveDeliveredAt(rescue: InternalFoodRescue): Date {
    return rescue.deliveryOtp.verifiedAt ?? rescue.updatedAt;
  }

  function getEffectiveEventAt(rescue: InternalFoodRescue): Date {
    if (rescue.status === "delivered") return getEffectiveDeliveredAt(rescue);
    if (rescue.status === "cancelled") {
      return rescue.cancelledAt ?? rescue.updatedAt;
    }
    return rescue.assignedAt;
  }

  function addListingQuantity(
    totals: QuantityTotalsByUnit,
    listing: FoodListing
  ): void {
    totals[listing.quantityUnit] = roundMetricValue(
      totals[listing.quantityUnit] + listing.quantity
    );
  }

  function buildTrends(
    rescues: InternalFoodRescue[],
    query: TrendFilterQuery
  ): ImpactTrendPoint[] {
    const map = new Map<
      string,
      { completedRescues: number; totals: QuantityTotalsByUnit }
    >();

    for (const rescue of rescues) {
      if (rescue.status !== "delivered") continue;
      const deliveredAt = getEffectiveDeliveredAt(rescue);
      if (query.startDate && deliveredAt < query.startDate) continue;
      if (query.endDate && deliveredAt > query.endDate) continue;
      const listing = store.listings.find((l) => l.id === rescue.listingId);
      if (!listing) continue;

      const period = formatUtcDateToPeriod(deliveredAt, query.interval);
      const entry = map.get(period) ?? {
        completedRescues: 0,
        totals: createEmptyQuantityTotals(),
      };
      entry.completedRescues += 1;
      addListingQuantity(entry.totals, listing);
      map.set(period, entry);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, val]) => ({
        period,
        completedRescues: val.completedRescues,
        quantityRescuedByUnit: val.totals,
      }));
  }

  function filterAdminRescues(
    filters: AdminAnalyticsFilterQuery
  ): InternalFoodRescue[] {
    return store.rescues.filter((rescue) => {
      if (filters.status && rescue.status !== filters.status) return false;
      const evtAt = getEffectiveEventAt(rescue);
      if (filters.startDate && evtAt < filters.startDate) return false;
      if (filters.endDate && evtAt > filters.endDate) return false;

      const listing = store.listings.find((l) => l.id === rescue.listingId);
      if (!listing) return false;
      if (filters.category && listing.category !== filters.category) {
        return false;
      }
      if (filters.foodType && listing.foodType !== filters.foodType) {
        return false;
      }

      if (filters.city || filters.district) {
        const ngo = store.ngos.find((n) => n.id === rescue.ngoId);
        if (!ngo) return false;
        if (
          filters.city &&
          ngo.city.toLowerCase() !== filters.city.toLowerCase()
        ) {
          return false;
        }
        if (
          filters.district &&
          ngo.district.toLowerCase() !== filters.district.toLowerCase()
        ) {
          return false;
        }
      }

      return true;
    });
  }

  return {
    async getPlatformOverview(): Promise<PlatformOverviewAnalytics> {
      const quantityRescuedByUnit = createEmptyQuantityTotals();
      const uniqueDonors = new Set<string>();
      const uniqueNgos = new Set<string>();
      let totalCompletedRescues = 0;
      let totalCancelledRescues = 0;
      let totalActiveRescues = 0;

      for (const rescue of store.rescues) {
        if (rescue.status === "delivered") {
          totalCompletedRescues += 1;
          uniqueDonors.add(rescue.donorId);
          uniqueNgos.add(rescue.ngoId);
          const listing = store.listings.find((l) => l.id === rescue.listingId);
          if (listing) addListingQuantity(quantityRescuedByUnit, listing);
        } else if (rescue.status === "cancelled") {
          totalCancelledRescues += 1;
        } else {
          totalActiveRescues += 1;
        }
      }

      return {
        totalListingsCreated: store.listings.length,
        totalCompletedRescues,
        totalCancelledRescues,
        totalActiveRescues,
        totalVerifiedNgos: store.ngos.filter(
          (n) => n.verificationStatus === "verified"
        ).length,
        totalRegisteredDonors: store.users.filter((u) => u.role === "donor")
          .length,
        totalRegisteredVolunteers: store.users.filter(
          (u) => u.role === "volunteer"
        ).length,
        quantityRescuedByUnit,
        uniqueDonorsWithCompletedRescue: uniqueDonors.size,
        uniqueNgosWithCompletedRescue: uniqueNgos.size,
      };
    },

    async getImpactTrends(query: TrendFilterQuery): Promise<ImpactTrendPoint[]> {
      return buildTrends(store.rescues, query);
    },

    async getDonorAnalytics(donorId: string, query: DonorAnalyticsQuery) {
      const donorListings = store.listings.filter((l) => l.donorId === donorId);
      const activeListings = donorListings.filter(
        (l) => l.status === "available" || l.status === "reserved"
      ).length;
      const cancelledListings = donorListings.filter(
        (l) => l.status === "cancelled"
      ).length;

      const deliveredRescues = store.rescues
        .filter((r) => r.donorId === donorId && r.status === "delivered")
        .sort(
          (a, b) =>
            getEffectiveDeliveredAt(b).getTime() -
            getEffectiveDeliveredAt(a).getTime()
        );

      const quantityRescuedByUnit = createEmptyQuantityTotals();
      for (const rescue of deliveredRescues) {
        const listing = store.listings.find((l) => l.id === rescue.listingId);
        if (listing) addListingQuantity(quantityRescuedByUnit, listing);
      }

      const start = (query.page - 1) * query.limit;
      const sliced = deliveredRescues.slice(start, start + query.limit);

      const recentCompletedRescues = sliced.map((rescue) => {
        const listing = store.listings.find((l) => l.id === rescue.listingId)!;
        const ngo = store.ngos.find((n) => n.id === rescue.ngoId)!;
        return {
          rescueId: rescue.id,
          listingId: rescue.listingId,
          foodName: listing.foodName,
          category: listing.category,
          foodType: listing.foodType,
          quantity: listing.quantity,
          quantityUnit: listing.quantityUnit,
          ngoOrganizationName: ngo.organizationName,
          deliveredAt: getEffectiveDeliveredAt(rescue),
        };
      });

      const report: DonorAnalyticsReport = {
        summary: {
          totalListingsCreated: donorListings.length,
          totalCompletedRescues: deliveredRescues.length,
          activeListings,
          cancelledListings,
          quantityRescuedByUnit,
        },
        recentCompletedRescues,
        completionTrend: buildTrends(deliveredRescues, query),
      };

      return { report, recentTotal: deliveredRescues.length };
    },

    async getNgoAnalytics(ngoId: string, query: NgoAnalyticsQuery) {
      const totalAcceptedOffers = store.offers.filter(
        (o) => o.ngoId === ngoId && o.status === "accepted"
      ).length;
      const ngoRescues = store.rescues.filter((r) => r.ngoId === ngoId);
      const deliveredRescues = ngoRescues
        .filter((r) => r.status === "delivered")
        .sort(
          (a, b) =>
            getEffectiveDeliveredAt(b).getTime() -
            getEffectiveDeliveredAt(a).getTime()
        );
      const activeAssignedRescues = ngoRescues.filter(
        (r) => r.status === "assigned" || r.status === "in_transit"
      ).length;
      const cancelledRescues = ngoRescues.filter(
        (r) => r.status === "cancelled"
      ).length;

      const quantityReceivedByUnit = createEmptyQuantityTotals();
      for (const rescue of deliveredRescues) {
        const listing = store.listings.find((l) => l.id === rescue.listingId);
        if (listing) addListingQuantity(quantityReceivedByUnit, listing);
      }

      const start = (query.page - 1) * query.limit;
      const sliced = deliveredRescues.slice(start, start + query.limit);
      const recentCompletedRescues = sliced.map((rescue) => {
        const listing = store.listings.find((l) => l.id === rescue.listingId)!;
        return {
          rescueId: rescue.id,
          listingId: rescue.listingId,
          foodName: listing.foodName,
          category: listing.category,
          foodType: listing.foodType,
          quantity: listing.quantity,
          quantityUnit: listing.quantityUnit,
          deliveredAt: getEffectiveDeliveredAt(rescue),
        };
      });

      const report: NgoAnalyticsReport = {
        summary: {
          totalAcceptedOffers,
          totalCompletedRescuesReceived: deliveredRescues.length,
          activeAssignedRescues,
          cancelledRescues,
          quantityReceivedByUnit,
        },
        recentCompletedRescues,
        completionTrend: buildTrends(deliveredRescues, query),
      };

      return { report, recentTotal: deliveredRescues.length };
    },

    async getVolunteerAnalytics(
      volunteerId: string,
      query: VolunteerAnalyticsQuery
    ) {
      const volRescues = store.rescues.filter(
        (r) => r.volunteerId === volunteerId
      );
      const deliveredRescues = volRescues
        .filter((r) => r.status === "delivered")
        .sort(
          (a, b) =>
            getEffectiveDeliveredAt(b).getTime() -
            getEffectiveDeliveredAt(a).getTime()
        );
      const activeAssignments = volRescues.filter(
        (r) => r.status === "assigned" || r.status === "in_transit"
      ).length;
      const cancelledAssignments = volRescues.filter(
        (r) => r.status === "cancelled"
      ).length;

      const denominator = volRescues.length;
      const numerator = deliveredRescues.length;
      const percentage =
        denominator === 0 ? 0 : roundMetricValue((numerator / denominator) * 100);

      const start = (query.page - 1) * query.limit;
      const sliced = deliveredRescues.slice(start, start + query.limit);
      const recentDeliveries = sliced.map((rescue) => {
        const listing = store.listings.find((l) => l.id === rescue.listingId)!;
        return {
          rescueId: rescue.id,
          listingId: rescue.listingId,
          foodName: listing.foodName,
          category: listing.category,
          foodType: listing.foodType,
          quantity: listing.quantity,
          quantityUnit: listing.quantityUnit,
          assignedAt: rescue.assignedAt,
          deliveredAt: getEffectiveDeliveredAt(rescue),
        };
      });

      const report: VolunteerAnalyticsReport = {
        summary: {
          totalAssignedRescues: denominator,
          totalCompletedDeliveries: numerator,
          activeAssignments,
          cancelledAssignments,
          deliveryCompletionRate: {
            percentage,
            numerator,
            denominator,
            definition:
              "totalCompletedDeliveries / totalAssignedRescues (all assigned, in_transit, delivered, and cancelled assignments)",
          },
        },
        recentDeliveries,
      };

      return { report, recentTotal: deliveredRescues.length };
    },

    async getAdminOverview(
      filters: AdminAnalyticsFilterQuery
    ): Promise<AdminOverviewAnalytics> {
      const overview = await this.getPlatformOverview();
      const matching = filterAdminRescues(filters);
      const quantityRescuedByUnit = createEmptyQuantityTotals();
      let completedRescues = 0;
      let activeRescues = 0;
      let cancelledRescues = 0;

      for (const rescue of matching) {
        if (rescue.status === "delivered") {
          completedRescues += 1;
          const listing = store.listings.find((l) => l.id === rescue.listingId);
          if (listing) addListingQuantity(quantityRescuedByUnit, listing);
        } else if (rescue.status === "cancelled") {
          cancelledRescues += 1;
        } else {
          activeRescues += 1;
        }
      }

      return {
        ...overview,
        filteredReport: {
          totalMatchingRescues: matching.length,
          completedRescues,
          activeRescues,
          cancelledRescues,
          quantityRescuedByUnit,
        },
      };
    },

    async getAdminTrends(
      filters: AdminTrendsFilterQuery
    ): Promise<ImpactTrendPoint[]> {
      if (filters.status && filters.status !== "delivered") {
        return [];
      }
      const matching = filterAdminRescues({ ...filters, status: "delivered" });
      return buildTrends(matching, filters);
    },
  };
}

function makeUser(
  role: UserProfile["role"],
  sub: string,
  ngoVerificationStatus: UserProfile["ngoVerificationStatus"] = "not_applicable"
): UserProfile {
  return {
    id: new mongoose.Types.ObjectId().toString(),
    cognitoSub: sub,
    email: `${sub}@private.test`,
    fullName: `Private ${sub}`,
    phoneNumber: "+919999900000",
    role,
    accountStatus: "active",
    ngoVerificationStatus,
    createdAt: new Date("2026-12-01T00:00:00Z"),
    updatedAt: new Date("2026-12-01T00:00:00Z"),
  };
}

function makeNgo(
  userId: string,
  name: string,
  city: string,
  district: string,
  verificationStatus: AdminNgoReviewProfile["verificationStatus"]
): AdminNgoReviewProfile {
  return {
    id: new mongoose.Types.ObjectId().toString(),
    userId,
    organizationName: name,
    registrationNumber: "REG-001",
    description: "Community shelter",
    contactPerson: "Secret Contact",
    contactPhone: "+919876543210",
    contactEmail: "secret-ngo@private.test",
    addressLine: "10 Main Road",
    city,
    district,
    state: "Karnataka",
    postalCode: "560001",
    location: { type: "Point", coordinates: [77.5946, 12.9716] },
    acceptedFoodTypes: ["vegetarian", "vegan"],
    maxMealCapacity: 500,
    operatingHours: { open: "08:00", close: "22:00" },
    operatingDays: ["monday", "tuesday", "wednesday"],
    isCurrentlyAccepting: true,
    verificationStatus,
    verificationNotes: "INTERNAL_ADMIN_NOTE_SECRET",
    verifiedAt: verificationStatus === "verified" ? new Date("2026-12-02T00:00:00Z") : null,
    verifiedBy: verificationStatus === "verified" ? new mongoose.Types.ObjectId().toString() : null,
    rejectedAt: null,
    createdAt: new Date("2026-12-01T00:00:00Z"),
    updatedAt: new Date("2026-12-02T00:00:00Z"),
  };
}

function makeListing(params: {
  donorId: string;
  foodName: string;
  category: FoodListing["category"];
  foodType: FoodListing["foodType"];
  quantity: number;
  quantityUnit: FoodListing["quantityUnit"];
  status: FoodListing["status"];
}): FoodListing {
  return {
    id: new mongoose.Types.ObjectId().toString(),
    donorId: params.donorId,
    foodName: params.foodName,
    description: "Fresh food",
    category: params.category,
    quantity: params.quantity,
    quantityUnit: params.quantityUnit,
    foodType: params.foodType,
    preparedAt: new Date("2026-12-10T10:00:00Z"),
    safeUntil: new Date("2026-12-10T16:00:00Z"),
    pickupAddress: "12 MG Road",
    location: { type: "Point", coordinates: [77.6, 12.97] },
    images: [
      {
        objectKey: "users/donor/food-listings/secret-image-key.jpg",
        contentType: "image/jpeg",
        size: 1024,
        uploadedAt: new Date("2026-12-10T10:05:00Z"),
      },
    ],
    status: params.status,
    createdAt: new Date("2026-12-10T10:05:00Z"),
    updatedAt: new Date("2026-12-10T10:05:00Z"),
  };
}

function makeOffer(params: {
  listingId: string;
  ngoId: string;
  donorId: string;
  status: FoodOffer["status"];
}): FoodOffer {
  return {
    id: new mongoose.Types.ObjectId().toString(),
    listingId: params.listingId,
    ngoId: params.ngoId,
    donorId: params.donorId,
    rank: 1,
    matchScore: 90,
    matchReasons: {
      distanceKm: 2,
      foodCompatibility: "exact",
      capacityFit: "sufficient",
      remainingSafeMinutes: 180,
      heuristicNote: "ok",
      breakdown: {
        proximityScore: 36,
        capacityScore: 28,
        safeWindowScore: 16,
        availabilityScore: 10,
      },
    },
    distanceKm: 2,
    estimatedTravelMinutes: null,
    status: params.status,
    offeredAt: new Date("2026-12-10T10:10:00Z"),
    respondedAt: new Date("2026-12-10T10:12:00Z"),
    expiresAt: new Date("2026-12-10T10:15:00Z"),
    createdAt: new Date("2026-12-10T10:10:00Z"),
    updatedAt: new Date("2026-12-10T10:12:00Z"),
  };
}

function makeRescue(params: {
  listingId: string;
  offerId: string;
  donorId: string;
  ngoId: string;
  ngoUserId: string;
  volunteerId: string;
  status: InternalFoodRescue["status"];
  assignedAt: Date;
  deliveredAt?: Date;
  cancelledAt?: Date;
}): InternalFoodRescue {
  const emptyOtp = {
    hash: "SECRET_OTP_HASH",
    encrypted: "SECRET_OTP_ENCRYPTED",
    expiresAt: params.assignedAt,
    attempts: 0,
    lastAttemptAt: null,
    lastGeneratedAt: params.assignedAt,
    verifiedAt: params.deliveredAt ?? null,
  };
  return {
    id: new mongoose.Types.ObjectId().toString(),
    listingId: params.listingId,
    offerId: params.offerId,
    donorId: params.donorId,
    ngoId: params.ngoId,
    ngoUserId: params.ngoUserId,
    volunteerId: params.volunteerId,
    assignedBy: params.ngoUserId,
    assignedAt: params.assignedAt,
    status: params.status,
    pickupOtp: { ...emptyOtp, verifiedAt: null },
    deliveryOtp: emptyOtp,
    pickupOtpStatus: {
      generated: true,
      expiresAt: params.assignedAt,
      verifiedAt: null,
      attempts: 0,
      maxAttempts: 5,
    },
    deliveryOtpStatus: {
      generated: true,
      expiresAt: params.assignedAt,
      verifiedAt: params.deliveredAt ?? null,
      attempts: 0,
      maxAttempts: 5,
    },
    pickupProof: {
      objectKey: "users/vol/rescue-proofs/secret-proof.jpg",
      contentType: "image/jpeg",
      size: 2048,
      uploadedAt: params.assignedAt,
      uploadedBy: params.volunteerId,
    },
    deliveryProof: null,
    cancelledAt: params.cancelledAt ?? null,
    cancelledBy: params.cancelledAt ? params.ngoUserId : null,
    cancellationReason: params.cancelledAt ? "Kitchen closed" : null,
    auditTrail: [],
    createdAt: params.assignedAt,
    updatedAt: params.deliveredAt ?? params.cancelledAt ?? params.assignedAt,
  };
}

describe("Module 9: Impact Analytics and Reporting", () => {
  const userRepo = createMemoryUserRepo();
  const ngoRepo = createMemoryNgoRepo();
  const store: AnalyticsTestStore = {
    users: [],
    ngos: [],
    listings: [],
    offers: [],
    rescues: [],
  };

  let donor1: UserProfile;
  let donor2: UserProfile;
  let ngoUser1: UserProfile;
  let ngoUser2: UserProfile;
  let ngoPendingUser: UserProfile;
  let volunteer1: UserProfile;
  let volunteer2: UserProfile;
  let adminUser: UserProfile;

  let ngo1: AdminNgoReviewProfile;
  let ngo2: AdminNgoReviewProfile;
  let pendingNgo: AdminNgoReviewProfile;

  let server: http.Server;
  let baseUrl = "";

  const authVerifier: CognitoTokenVerifier = {
    async verifyAccessToken(token: string): Promise<VerifiedCognitoIdentity> {
      const mapping: Record<string, UserProfile> = {
        "tok-donor-1": donor1,
        "tok-donor-2": donor2,
        "tok-ngo-1": ngoUser1,
        "tok-ngo-2": ngoUser2,
        "tok-ngo-pending": ngoPendingUser,
        "tok-vol-1": volunteer1,
        "tok-vol-2": volunteer2,
        "tok-admin": adminUser,
      };
      const found = mapping[token];
      if (!found) {
        throw new ApiError(401, "Invalid token.", "INVALID_TOKEN");
      }
      return {
        cognitoSub: found.cognitoSub,
        email: found.email,
        fullName: found.fullName,
        tokenUse: "access",
      };
    },
  };

  before(async () => {
    const app = createApp({
      authVerifier,
      userRepository: userRepo,
      ngoRepository: ngoRepo,
      analyticsRepository: createInMemoryAnalyticsRepository(store),
      checkDatabaseReady: () => true,
    });

    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  function seedStandardDataset() {
    store.users = [
      donor1,
      donor2,
      ngoUser1,
      ngoUser2,
      ngoPendingUser,
      volunteer1,
      volunteer2,
      adminUser,
    ];
    store.ngos = [ngo1, ngo2, pendingNgo];

    // Donor 1 listings:
    // L1: delivered (30 plates rice) on 2026-12-10 -> Ngo1, Vol1
    // L2: delivered (12.5 kg cooked_meal) on 2026-12-17 -> Ngo1, Vol1 (different ISO week!)
    // L3: in_transit (50 packets snacks) -> Ngo1, Vol1 (NOT completed impact!)
    // L4: available (20 litres milk) -> no rescue
    // L5: cancelled (15 plates) -> rescue cancelled -> Ngo2, Vol2
    const l1 = makeListing({
      donorId: donor1.id,
      foodName: "Veg Pulao",
      category: "rice",
      foodType: "vegetarian",
      quantity: 30,
      quantityUnit: "plates",
      status: "collected",
    });
    const l2 = makeListing({
      donorId: donor1.id,
      foodName: "Dal Tadka",
      category: "cooked_meal",
      foodType: "vegan",
      quantity: 12.5,
      quantityUnit: "kg",
      status: "collected",
    });
    const l3 = makeListing({
      donorId: donor1.id,
      foodName: "Evening Samosas",
      category: "snacks",
      foodType: "vegetarian",
      quantity: 50,
      quantityUnit: "packets",
      status: "reserved",
    });
    const l4 = makeListing({
      donorId: donor1.id,
      foodName: "Buttermilk",
      category: "other",
      foodType: "vegetarian",
      quantity: 20,
      quantityUnit: "litres",
      status: "available",
    });
    const l5 = makeListing({
      donorId: donor1.id,
      foodName: "Roti Sabzi",
      category: "bread",
      foodType: "vegetarian",
      quantity: 15,
      quantityUnit: "plates",
      status: "cancelled",
    });

    // Donor 2 listings:
    // L6: delivered (8 litres soup) on 2027-01-05 -> Ngo2, Vol2 (new month!)
    // L7: reserved + accepted offer ONLY (NO rescue yet! Must NOT count as completed)
    const l6 = makeListing({
      donorId: donor2.id,
      foodName: "Tomato Soup",
      category: "cooked_meal",
      foodType: "vegan",
      quantity: 8,
      quantityUnit: "litres",
      status: "collected",
    });
    const l7 = makeListing({
      donorId: donor2.id,
      foodName: "Accepted Only Food",
      category: "rice",
      foodType: "vegetarian",
      quantity: 100,
      quantityUnit: "plates",
      status: "reserved",
    });

    store.listings = [l1, l2, l3, l4, l5, l6, l7];

    const o1 = makeOffer({
      listingId: l1.id,
      ngoId: ngo1.id,
      donorId: donor1.id,
      status: "accepted",
    });
    const o2 = makeOffer({
      listingId: l2.id,
      ngoId: ngo1.id,
      donorId: donor1.id,
      status: "accepted",
    });
    const o3 = makeOffer({
      listingId: l3.id,
      ngoId: ngo1.id,
      donorId: donor1.id,
      status: "accepted",
    });
    const o5 = makeOffer({
      listingId: l5.id,
      ngoId: ngo2.id,
      donorId: donor1.id,
      status: "accepted",
    });
    const o6 = makeOffer({
      listingId: l6.id,
      ngoId: ngo2.id,
      donorId: donor2.id,
      status: "accepted",
    });
    const o7 = makeOffer({
      listingId: l7.id,
      ngoId: ngo2.id,
      donorId: donor2.id,
      status: "accepted",
    });
    store.offers = [o1, o2, o3, o5, o6, o7];

    store.rescues = [
      makeRescue({
        listingId: l1.id,
        offerId: o1.id,
        donorId: donor1.id,
        ngoId: ngo1.id,
        ngoUserId: ngoUser1.id,
        volunteerId: volunteer1.id,
        status: "delivered",
        assignedAt: new Date("2026-12-10T11:00:00Z"),
        deliveredAt: new Date("2026-12-10T12:00:00Z"),
      }),
      makeRescue({
        listingId: l2.id,
        offerId: o2.id,
        donorId: donor1.id,
        ngoId: ngo1.id,
        ngoUserId: ngoUser1.id,
        volunteerId: volunteer1.id,
        status: "delivered",
        assignedAt: new Date("2026-12-17T11:00:00Z"),
        deliveredAt: new Date("2026-12-17T12:30:00Z"),
      }),
      makeRescue({
        listingId: l3.id,
        offerId: o3.id,
        donorId: donor1.id,
        ngoId: ngo1.id,
        ngoUserId: ngoUser1.id,
        volunteerId: volunteer1.id,
        status: "in_transit",
        assignedAt: new Date("2026-12-18T09:00:00Z"),
      }),
      makeRescue({
        listingId: l5.id,
        offerId: o5.id,
        donorId: donor1.id,
        ngoId: ngo2.id,
        ngoUserId: ngoUser2.id,
        volunteerId: volunteer2.id,
        status: "cancelled",
        assignedAt: new Date("2026-12-19T10:00:00Z"),
        cancelledAt: new Date("2026-12-19T10:30:00Z"),
      }),
      makeRescue({
        listingId: l6.id,
        offerId: o6.id,
        donorId: donor2.id,
        ngoId: ngo2.id,
        ngoUserId: ngoUser2.id,
        volunteerId: volunteer2.id,
        status: "delivered",
        assignedAt: new Date("2027-01-05T14:00:00Z"),
        deliveredAt: new Date("2027-01-05T15:00:00Z"),
      }),
    ];
  }

  beforeEach(() => {
    userRepo.clear();
    ngoRepo.clear();

    donor1 = makeUser("donor", "donor-1");
    donor2 = makeUser("donor", "donor-2");
    ngoUser1 = makeUser("ngo", "ngo-1", "verified");
    ngoUser2 = makeUser("ngo", "ngo-2", "verified");
    ngoPendingUser = makeUser("ngo", "ngo-pending", "pending");
    volunteer1 = makeUser("volunteer", "vol-1");
    volunteer2 = makeUser("volunteer", "vol-2");
    adminUser = makeUser("admin", "admin-1");

    ngo1 = makeNgo(ngoUser1.id, "Seva Trust", "Bengaluru", "Bengaluru Urban", "verified");
    ngo2 = makeNgo(ngoUser2.id, "Annapurna Care", "Mysuru", "Mysuru", "verified");
    pendingNgo = makeNgo(ngoPendingUser.id, "Pending NGO", "Pune", "Pune", "pending");

    for (const u of [
      donor1,
      donor2,
      ngoUser1,
      ngoUser2,
      ngoPendingUser,
      volunteer1,
      volunteer2,
      adminUser,
    ]) {
      userRepo.seed(u);
    }
    for (const n of [ngo1, ngo2, pendingNgo]) {
      ngoRepo.seed(n);
    }

    seedStandardDataset();
  });

  async function getJson(path: string, token?: string) {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, { headers });
    const body = (await res.json()) as Record<string, unknown>;
    return { status: res.status, body };
  }

  it("1, 2, 3, 4. calculates accurate platform overview, counts only delivered rescues, excludes cancelled/in-transit/accepted-only, and separates units", async () => {
    const res = await getJson("/analytics/overview", "tok-donor-1");
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);

    const data = res.body.data as PlatformOverviewAnalytics;
    assert.equal(data.totalListingsCreated, 7);
    assert.equal(data.totalCompletedRescues, 3);
    assert.equal(data.totalCancelledRescues, 1);
    assert.equal(data.totalActiveRescues, 1);
    assert.equal(data.totalVerifiedNgos, 2);
    assert.equal(data.totalRegisteredDonors, 2);
    assert.equal(data.totalRegisteredVolunteers, 2);
    assert.equal(data.uniqueDonorsWithCompletedRescue, 2);
    assert.equal(data.uniqueNgosWithCompletedRescue, 2);

    assert.deepEqual(data.quantityRescuedByUnit, {
      plates: 30,
      kg: 12.5,
      packets: 0,
      litres: 8,
    });
  });

  it("5. handles empty database gracefully across overview, trends, and actor endpoints", async () => {
    store.listings = [];
    store.offers = [];
    store.rescues = [];
    store.ngos = [ngo1];
    store.users = [donor1, ngoUser1, volunteer1, adminUser];

    const overview = await getJson("/analytics/overview", "tok-donor-1");
    assert.equal(overview.status, 200);
    const overviewData = overview.body.data as PlatformOverviewAnalytics;
    assert.equal(overviewData.totalListingsCreated, 0);
    assert.equal(overviewData.totalCompletedRescues, 0);
    assert.deepEqual(overviewData.quantityRescuedByUnit, {
      plates: 0,
      kg: 0,
      packets: 0,
      litres: 0,
    });

    const trends = await getJson("/analytics/trends?interval=daily", "tok-donor-1");
    assert.equal(trends.status, 200);
    assert.deepEqual(trends.body.data, []);

    const vol = await getJson("/analytics/volunteer", "tok-vol-1");
    assert.equal(vol.status, 200);
    const volData = vol.body.data as VolunteerAnalyticsReport;
    assert.equal(volData.summary.deliveryCompletionRate.denominator, 0);
    assert.equal(volData.summary.deliveryCompletionRate.percentage, 0);
    assert.equal(
      (vol.body.meta as Record<string, unknown>).totalPages,
      0
    );
  });

  it("6 & 7. aggregates daily, weekly, and monthly UTC trends and rejects invalid dates/ranges", async () => {
    const daily = await getJson("/analytics/trends?interval=daily", "tok-donor-1");
    assert.equal(daily.status, 200);
    const dailyPoints = daily.body.data as ImpactTrendPoint[];
    assert.deepEqual(
      dailyPoints.map((p) => p.period),
      ["2026-12-10", "2026-12-17", "2027-01-05"]
    );
    assert.equal((daily.body.meta as Record<string, unknown>).timezone, "UTC");
    assert.equal((daily.body.meta as Record<string, unknown>).interval, "daily");

    const weekly = await getJson("/analytics/trends?interval=weekly", "tok-donor-1");
    assert.equal(weekly.status, 200);
    const weeklyPoints = weekly.body.data as ImpactTrendPoint[];
    assert.deepEqual(
      weeklyPoints.map((p) => p.period),
      ["2026-W50", "2026-W51", "2027-W01"]
    );

    const monthly = await getJson(
      "/analytics/trends?interval=monthly&startDate=2026-12-01&endDate=2026-12-31",
      "tok-donor-1"
    );
    assert.equal(monthly.status, 200);
    const monthlyPoints = monthly.body.data as ImpactTrendPoint[];
    assert.equal(monthlyPoints.length, 1);
    assert.equal(monthlyPoints[0]?.period, "2026-12");
    assert.equal(monthlyPoints[0]?.completedRescues, 2);
    assert.deepEqual(monthlyPoints[0]?.quantityRescuedByUnit, {
      plates: 30,
      kg: 12.5,
      packets: 0,
      litres: 0,
    });

    const reversedRange = await getJson(
      "/analytics/trends?startDate=2026-12-20&endDate=2026-12-10",
      "tok-donor-1"
    );
    assert.equal(reversedRange.status, 400);

    const impossibleDate = await getJson(
      "/analytics/trends?startDate=2026-02-31",
      "tok-donor-1"
    );
    assert.equal(impossibleDate.status, 400);
  });

  it("8 & 14. enforces donor isolation, pagination limits, and role guards on /analytics/donor", async () => {
    const d1 = await getJson("/analytics/donor?page=1&limit=1", "tok-donor-1");
    assert.equal(d1.status, 200);
    const d1Data = d1.body.data as DonorAnalyticsReport;
    assert.equal(d1Data.summary.totalListingsCreated, 5);
    assert.equal(d1Data.summary.totalCompletedRescues, 2);
    assert.equal(d1Data.summary.activeListings, 2);
    assert.equal(d1Data.summary.cancelledListings, 1);
    assert.deepEqual(d1Data.summary.quantityRescuedByUnit, {
      plates: 30,
      kg: 12.5,
      packets: 0,
      litres: 0,
    });
    assert.equal(d1Data.recentCompletedRescues.length, 1);
    assert.equal(d1Data.recentCompletedRescues[0]?.foodName, "Dal Tadka");
    assert.deepEqual((d1.body.meta as Record<string, unknown>).total, 2);
    assert.deepEqual((d1.body.meta as Record<string, unknown>).totalPages, 2);

    const d2 = await getJson("/analytics/donor", "tok-donor-2");
    assert.equal(d2.status, 200);
    const d2Data = d2.body.data as DonorAnalyticsReport;
    assert.equal(d2Data.summary.totalListingsCreated, 2);
    assert.equal(d2Data.summary.totalCompletedRescues, 1);
    assert.deepEqual(d2Data.summary.quantityRescuedByUnit, {
      plates: 0,
      kg: 0,
      packets: 0,
      litres: 8,
    });

    // Rejects arbitrary client parameter injection and oversized limit (> 50)
    const injectedParam = await getJson(
      `/analytics/donor?donorId=${donor2.id}`,
      "tok-donor-1"
    );
    assert.equal(injectedParam.status, 400);

    const overLimit = await getJson("/analytics/donor?limit=51", "tok-donor-1");
    assert.equal(overLimit.status, 400);

    const ngoForbidden = await getJson("/analytics/donor", "tok-ngo-1");
    assert.equal(ngoForbidden.status, 403);
  });

  it("9 & 12. enforces NGO isolation and blocks unverified NGOs from /analytics/ngo", async () => {
    const unverified = await getJson("/analytics/ngo", "tok-ngo-pending");
    assert.equal(unverified.status, 403);
    assert.equal(
      (unverified.body.error as Record<string, unknown>).code,
      "NGO_NOT_VERIFIED"
    );

    const n1 = await getJson("/analytics/ngo", "tok-ngo-1");
    assert.equal(n1.status, 200);
    const n1Data = n1.body.data as NgoAnalyticsReport;
    assert.equal(n1Data.summary.totalAcceptedOffers, 3);
    assert.equal(n1Data.summary.totalCompletedRescuesReceived, 2);
    assert.equal(n1Data.summary.activeAssignedRescues, 1);
    assert.equal(n1Data.summary.cancelledRescues, 0);
    assert.deepEqual(n1Data.summary.quantityReceivedByUnit, {
      plates: 30,
      kg: 12.5,
      packets: 0,
      litres: 0,
    });

    const n2 = await getJson("/analytics/ngo", "tok-ngo-2");
    assert.equal(n2.status, 200);
    const n2Data = n2.body.data as NgoAnalyticsReport;
    assert.equal(n2Data.summary.totalAcceptedOffers, 3);
    assert.equal(n2Data.summary.totalCompletedRescuesReceived, 1);
    assert.equal(n2Data.summary.cancelledRescues, 1);
    assert.deepEqual(n2Data.summary.quantityReceivedByUnit, {
      plates: 0,
      kg: 0,
      packets: 0,
      litres: 8,
    });
  });

  it("10 & 13. enforces volunteer isolation and calculates exact completion rate denominator", async () => {
    const v1 = await getJson("/analytics/volunteer", "tok-vol-1");
    assert.equal(v1.status, 200);
    const v1Data = v1.body.data as VolunteerAnalyticsReport;
    assert.equal(v1Data.summary.totalAssignedRescues, 3);
    assert.equal(v1Data.summary.totalCompletedDeliveries, 2);
    assert.equal(v1Data.summary.activeAssignments, 1);
    assert.equal(v1Data.summary.cancelledAssignments, 0);
    assert.equal(v1Data.summary.deliveryCompletionRate.numerator, 2);
    assert.equal(v1Data.summary.deliveryCompletionRate.denominator, 3);
    assert.equal(v1Data.summary.deliveryCompletionRate.percentage, 66.667);

    const v2 = await getJson("/analytics/volunteer", "tok-vol-2");
    assert.equal(v2.status, 200);
    const v2Data = v2.body.data as VolunteerAnalyticsReport;
    assert.equal(v2Data.summary.totalAssignedRescues, 2);
    assert.equal(v2Data.summary.totalCompletedDeliveries, 1);
    assert.equal(v2Data.summary.cancelledAssignments, 1);
    assert.equal(v2Data.summary.deliveryCompletionRate.percentage, 50);

    const donorForbidden = await getJson("/analytics/volunteer", "tok-donor-1");
    assert.equal(donorForbidden.status, 403);
  });

  it("11. protects admin analytics endpoints and supports city, category, foodType, status, and date filters", async () => {
    const unauth = await getJson("/admin/analytics/overview");
    assert.equal(unauth.status, 401);

    const nonAdmin = await getJson("/admin/analytics/overview", "tok-donor-1");
    assert.equal(nonAdmin.status, 403);

    const nonAdminTrends = await getJson("/admin/analytics/trends", "tok-ngo-1");
    assert.equal(nonAdminTrends.status, 403);

    const byCity = await getJson(
      "/admin/analytics/overview?city=bengaluru&category=rice",
      "tok-admin"
    );
    assert.equal(byCity.status, 200);
    const byCityData = byCity.body.data as AdminOverviewAnalytics;
    assert.equal(byCityData.filteredReport.totalMatchingRescues, 1);
    assert.equal(byCityData.filteredReport.completedRescues, 1);
    assert.deepEqual(byCityData.filteredReport.quantityRescuedByUnit, {
      plates: 30,
      kg: 0,
      packets: 0,
      litres: 0,
    });

    const cancelledOnly = await getJson(
      "/admin/analytics/overview?status=cancelled&city=mysuru",
      "tok-admin"
    );
    assert.equal(cancelledOnly.status, 200);
    const cancelledData = cancelledOnly.body.data as AdminOverviewAnalytics;
    assert.equal(cancelledData.filteredReport.totalMatchingRescues, 1);
    assert.equal(cancelledData.filteredReport.cancelledRescues, 1);
    assert.equal(cancelledData.filteredReport.completedRescues, 0);
    assert.deepEqual(cancelledData.filteredReport.quantityRescuedByUnit, {
      plates: 0,
      kg: 0,
      packets: 0,
      litres: 0,
    });

    const adminTrends = await getJson(
      "/admin/analytics/trends?interval=monthly&foodType=vegan",
      "tok-admin"
    );
    assert.equal(adminTrends.status, 200);
    const veganTrends = adminTrends.body.data as ImpactTrendPoint[];
    assert.equal(veganTrends.length, 2);
    assert.equal(veganTrends[0]?.period, "2026-12");
    assert.equal(veganTrends[1]?.period, "2027-01");
  });

  it("15. ensures zero sensitive PII, internal notes, OTP secrets, or S3 keys leak in any analytics response", async () => {
    const endpoints = [
      { path: "/analytics/overview", token: "tok-donor-1" },
      { path: "/analytics/trends", token: "tok-donor-1" },
      { path: "/analytics/donor", token: "tok-donor-1" },
      { path: "/analytics/ngo", token: "tok-ngo-1" },
      { path: "/analytics/volunteer", token: "tok-vol-1" },
      { path: "/admin/analytics/overview", token: "tok-admin" },
      { path: "/admin/analytics/trends", token: "tok-admin" },
    ];

    const forbiddenFragments = [
      "@private.test",
      "+919999900000",
      "+919876543210",
      "Secret Contact",
      "INTERNAL_ADMIN_NOTE_SECRET",
      "SECRET_OTP_HASH",
      "SECRET_OTP_ENCRYPTED",
      "secret-proof.jpg",
      "secret-image-key.jpg",
      "cognitoSub",
    ];

    for (const ep of endpoints) {
      const res = await getJson(ep.path, ep.token);
      assert.equal(res.status, 200, `Expected 200 for ${ep.path}`);
      const serialized = JSON.stringify(res.body);
      for (const secret of forbiddenFragments) {
        assert.equal(
          serialized.includes(secret),
          false,
          `Sensitive fragment '${secret}' leaked in ${ep.path}`
        );
      }
    }
  });
});
