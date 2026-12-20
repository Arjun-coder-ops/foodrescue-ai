import { Router, type RequestHandler } from "express";
import { env, type AiEnvConfig } from "../../config/env.js";
import { requireAuth, requireRole } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createAiController } from "./ai.controller.js";
import {
  defaultAiFoodIntelligenceService,
  type AiFoodIntelligenceService,
} from "./ai.service.js";

export function createAiUserRateLimiter(
  config: Pick<AiEnvConfig, "rateLimitMaxRequests" | "rateLimitWindowMs"> = env.ai,
  nowProvider: () => number = () => Date.now()
): RequestHandler {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req, res, next) => {
    const userId = req.user?.id ?? req.auth?.cognitoSub;
    if (!userId) {
      next();
      return;
    }

    const now = nowProvider();
    const current = buckets.get(userId);

    if (!current || now >= current.resetAt) {
      buckets.set(userId, {
        count: 1,
        resetAt: now + config.rateLimitWindowMs,
      });
      next();
      return;
    }

    if (current.count >= config.rateLimitMaxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((current.resetAt - now) / 1000)
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      next(
        new ApiError(
          429,
          "Too many AI extraction requests. Please wait before trying again.",
          "AI_USER_RATE_LIMITED",
          { retryAfterSeconds }
        )
      );
      return;
    }

    current.count += 1;
    next();
  };
}

export interface AiRouterDependencies {
  aiService?: AiFoodIntelligenceService;
  authMiddleware?: RequestHandler;
  rateLimiterMiddleware?: RequestHandler;
  config?: AiEnvConfig;
}

export function createAiRouter(deps: AiRouterDependencies = {}): Router {
  const router = Router();
  const config = deps.config ?? env.ai;
  const auth = deps.authMiddleware ?? requireAuth();
  const controller = createAiController(
    deps.aiService ?? defaultAiFoodIntelligenceService,
    config
  );
  const rateLimiter =
    deps.rateLimiterMiddleware ?? createAiUserRateLimiter(config);

  router.use(auth);
  router.use(requireRole("donor"));
  router.use(rateLimiter);

  router.post(
    "/extract-food-details",
    asyncHandler(controller.extractFoodDetails)
  );
  router.post(
    "/audio/presigned-url",
    asyncHandler(controller.createPresignedAudioUrl)
  );
  router.post(
    "/audio/transcriptions",
    asyncHandler(controller.startTranscription)
  );
  router.get(
    "/audio/transcriptions/:jobId",
    asyncHandler(controller.getTranscriptionStatus)
  );
  router.get("/extractions/:id", asyncHandler(controller.getExtractionById));

  return router;
}

export const aiRouter = createAiRouter();
