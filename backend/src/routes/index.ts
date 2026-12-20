import { Router, type RequestHandler } from "express";
import type { AiEnvConfig } from "../config/env.js";
import {
  createRequireAuth,
  createVerifyCognitoToken,
} from "../middleware/auth.middleware.js";
import type { CognitoTokenVerifier } from "../modules/auth/auth.types.js";
import { createAdminNgoController } from "../modules/admin/admin-ngos.controller.js";
import { createAdminOpsController } from "../modules/admin/admin-ops.controller.js";
import {
  createAdminOpsService,
  type AdminOpsRepository,
} from "../modules/admin/admin-ops.service.js";
import { createAdminRouter } from "../modules/admin/admin.routes.js";
import type { AiRepository } from "../modules/ai/ai.model.js";
import { createAiRouter } from "../modules/ai/ai.routes.js";
import { createAiFoodIntelligenceService } from "../modules/ai/ai.service.js";
import type { BedrockFoodExtractor } from "../modules/ai/bedrock.service.js";
import type { TranscribeService } from "../modules/ai/transcribe.service.js";
import { createAnalyticsController } from "../modules/analytics/analytics.controller.js";
import type { AnalyticsRepository } from "../modules/analytics/analytics.repository.js";
import { createAnalyticsRouter } from "../modules/analytics/analytics.routes.js";
import { createAnalyticsService } from "../modules/analytics/analytics.service.js";
import { createAuthController } from "../modules/auth/auth.controller.js";
import { createAuthRouter } from "../modules/auth/auth.routes.js";
import { healthRouter } from "../modules/health/health.routes.js";
import { createListingController } from "../modules/listings/listing.controller.js";
import { createListingRouter } from "../modules/listings/listing.routes.js";
import {
  createListingService,
  type ListingRepository,
} from "../modules/listings/listing.service.js";
import { createMatchingController } from "../modules/matching/matching.controller.js";
import {
  createMatchingListingRouter,
  createMatchingNgoRouter,
} from "../modules/matching/matching.routes.js";
import {
  createMatchingService,
  type MatchingRepository,
} from "../modules/matching/matching.service.js";
import { createNgoController } from "../modules/ngos/ngo.controller.js";
import { createNgoRouter } from "../modules/ngos/ngo.routes.js";
import {
  createNgoService,
  type NgoRepository,
} from "../modules/ngos/ngo.service.js";
import { createNotificationController } from "../modules/notifications/notification.controller.js";
import { createNotificationRouter } from "../modules/notifications/notification.routes.js";
import {
  createNotificationService,
  type NotificationRepository,
  type NotificationService,
} from "../modules/notifications/notification.service.js";
import type { OtpSecurityService } from "../modules/pickups/otp.service.js";
import { createPickupController } from "../modules/pickups/pickup.controller.js";
import { createPickupRouter } from "../modules/pickups/pickup.routes.js";
import {
  createPickupService,
  type PickupRepository,
} from "../modules/pickups/pickup.service.js";
import type { ObjectStorageService } from "../modules/uploads/s3.service.js";
import { createUploadController } from "../modules/uploads/upload.controller.js";
import { createUploadRouter } from "../modules/uploads/upload.routes.js";
import { createUserController } from "../modules/users/user.controller.js";
import { createUserRouter } from "../modules/users/user.routes.js";
import {
  createUserService,
  type UserRepository,
} from "../modules/users/user.service.js";

export interface ApiRouterDependencies {
  authVerifier?: CognitoTokenVerifier;
  userRepository?: UserRepository;
  listingRepository?: ListingRepository;
  ngoRepository?: NgoRepository;
  matchingRepository?: MatchingRepository;
  pickupRepository?: PickupRepository;
  notificationRepository?: NotificationRepository;
  notificationService?: NotificationService;
  aiRepository?: AiRepository;
  analyticsRepository?: AnalyticsRepository;
  adminOpsRepository?: AdminOpsRepository;
  bedrockService?: BedrockFoodExtractor;
  transcribeService?: TranscribeService;
  aiConfig?: AiEnvConfig;
  aiRateLimiterMiddleware?: RequestHandler;
  storageService?: ObjectStorageService;
  otpService?: OtpSecurityService;
  checkDatabaseReady?: () => boolean;
  nowProvider?: () => Date;
  isProductionProvider?: () => boolean;
}

export function createApiV1Router(deps: ApiRouterDependencies = {}): Router {
  const router = Router();

  const userSvc = createUserService({
    repository: deps.userRepository,
    checkDatabaseReady: deps.checkDatabaseReady,
  });

  const listingSvc = createListingService({
    repository: deps.listingRepository,
    storageService: deps.storageService,
    checkDatabaseReady: deps.checkDatabaseReady,
  });

  const notifSvc =
    deps.notificationService ??
    createNotificationService({
      repository: deps.notificationRepository,
      checkDatabaseReady: deps.notificationRepository
        ? deps.checkDatabaseReady
        : undefined,
      nowProvider: deps.nowProvider,
    });

  const ngoSvc = createNgoService({
    repository: deps.ngoRepository,
    notificationService: notifSvc,
    checkDatabaseReady: deps.checkDatabaseReady,
  });

  const matchingSvc = createMatchingService({
    listingRepository: deps.listingRepository,
    ngoRepository: deps.ngoRepository,
    matchingRepository: deps.matchingRepository,
    notificationService: notifSvc,
    checkDatabaseReady: deps.checkDatabaseReady,
    nowProvider: deps.nowProvider,
  });

  const pickupSvc = createPickupService({
    repository: deps.pickupRepository,
    ngoRepository: deps.ngoRepository,
    storageService: deps.storageService,
    otpService: deps.otpService,
    notificationService: notifSvc,
    checkDatabaseReady: deps.checkDatabaseReady,
    nowProvider: deps.nowProvider,
    isProductionProvider: deps.isProductionProvider,
  });

  const aiSvc = createAiFoodIntelligenceService({
    repository: deps.aiRepository,
    bedrockService: deps.bedrockService,
    transcribeService: deps.transcribeService,
    storageService: deps.storageService,
    config: deps.aiConfig,
    checkDatabaseReady: deps.checkDatabaseReady,
    nowProvider: deps.nowProvider,
  });

  const analyticsSvc = createAnalyticsService({
    analyticsRepository: deps.analyticsRepository,
    ngoRepository: deps.ngoRepository,
    checkDatabaseReady: deps.checkDatabaseReady,
  });
  const analyticsCtrl = createAnalyticsController(analyticsSvc);

  const adminOpsSvc = createAdminOpsService({
    repository: deps.adminOpsRepository,
    checkDatabaseReady: deps.checkDatabaseReady,
  });
  const adminOpsCtrl = createAdminOpsController(adminOpsSvc);

  const verifyTokenMiddleware = createVerifyCognitoToken(deps.authVerifier);
  const authMiddleware = createRequireAuth({
    verifier: deps.authVerifier,
    checkDatabaseReady: deps.checkDatabaseReady,
    findUserBySub: deps.userRepository
      ? (sub) => deps.userRepository!.findByCognitoSub(sub)
      : undefined,
  });

  const authRoutes = createAuthRouter({
    verifyTokenMiddleware,
    controller: createAuthController(userSvc),
  });

  const userRoutes = createUserRouter({
    authMiddleware,
    controller: createUserController(userSvc),
  });

  const uploadRoutes = createUploadRouter({
    authMiddleware,
    controller: createUploadController(deps.storageService),
  });

  const listingRoutes = createListingRouter({
    authMiddleware,
    controller: createListingController(listingSvc),
  });

  const matchingCtrl = createMatchingController(matchingSvc);
  const matchingListingRoutes = createMatchingListingRouter({
    authMiddleware,
    controller: matchingCtrl,
  });
  const matchingNgoRoutes = createMatchingNgoRouter({
    authMiddleware,
    controller: matchingCtrl,
  });

  const ngoRoutes = createNgoRouter({
    authMiddleware,
    controller: createNgoController(ngoSvc),
  });

  const adminRoutes = createAdminRouter({
    authMiddleware,
    ngoController: createAdminNgoController(ngoSvc),
    analyticsController: analyticsCtrl,
    opsController: adminOpsCtrl,
  });

  const analyticsRoutes = createAnalyticsRouter({
    authMiddleware,
    controller: analyticsCtrl,
  });

  const pickupRoutes = createPickupRouter({
    authMiddleware,
    controller: createPickupController(pickupSvc),
  });

  const aiRoutes = createAiRouter({
    aiService: aiSvc,
    authMiddleware,
    rateLimiterMiddleware: deps.aiRateLimiterMiddleware,
    config: deps.aiConfig,
  });

  const notificationRoutes = createNotificationRouter({
    authMiddleware,
    controller: createNotificationController(notifSvc),
  });

  router.use("/health", healthRouter);
  router.use("/auth", authRoutes);
  router.use("/users", userRoutes);
  router.use("/uploads", uploadRoutes);
  router.use("/listings", matchingListingRoutes);
  router.use("/listings", listingRoutes);
  // Mount matching NGO offer routes before /ngos/:id so /ngos/offers is not matched as :id
  router.use("/ngos", matchingNgoRoutes);
  router.use("/ngos", ngoRoutes);
  router.use("/admin", adminRoutes);
  router.use("/rescues", pickupRoutes);
  router.use("/ai", aiRoutes);
  router.use("/analytics", analyticsRoutes);
  router.use("/notifications", notificationRoutes);

  return router;
}

export const apiV1Router = createApiV1Router();
