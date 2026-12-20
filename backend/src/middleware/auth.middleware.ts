import type { NextFunction, Request, RequestHandler, Response } from "express";
import { isDatabaseConnected } from "../config/database.js";
import type { CognitoTokenVerifier } from "../modules/auth/auth.types.js";
import { defaultCognitoVerifier } from "../modules/auth/cognito.service.js";
import { UserModel, toPublicUserProfile } from "../modules/users/user.model.js";
import type { UserProfile, UserRole } from "../modules/users/user.types.js";
import { ApiError } from "../utils/apiError.js";

export interface AuthMiddlewareDependencies {
  verifier?: CognitoTokenVerifier;
  checkDatabaseReady?: () => boolean;
  findUserBySub?: (cognitoSub: string) => Promise<UserProfile | null>;
}

export function extractBearerToken(authorizationHeader?: string): string {
  if (!authorizationHeader) {
    throw new ApiError(
      401,
      "Authorization header is required.",
      "AUTH_MISSING_TOKEN"
    );
  }

  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
    throw new ApiError(
      401,
      "Authorization header must use Bearer <token> format.",
      "AUTH_INVALID_FORMAT"
    );
  }

  return parts[1];
}

async function defaultFindUserBySub(
  cognitoSub: string
): Promise<UserProfile | null> {
  const doc = await UserModel.findOne({ cognitoSub }).exec();
  return doc ? toPublicUserProfile(doc) : null;
}

/**
 * Verifies the Cognito Bearer access token and attaches `req.auth`
 * without requiring a pre-existing MongoDB user profile.
 */
export function createVerifyCognitoToken(
  verifier: CognitoTokenVerifier = defaultCognitoVerifier
): RequestHandler {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const token = extractBearerToken(req.headers.authorization);
      const identity = await verifier.verifyAccessToken(token);
      req.auth = identity;
      next();
    } catch (error: unknown) {
      next(error);
    }
  };
}

/**
 * Verifies the Cognito Bearer access token, ensures database availability,
 * loads the user profile into `req.user`, and rejects suspended accounts.
 */
export function createRequireAuth(
  deps: AuthMiddlewareDependencies = {}
): RequestHandler {
  const verifier = deps.verifier ?? defaultCognitoVerifier;
  const checkDatabaseReady = deps.checkDatabaseReady ?? isDatabaseConnected;
  const findUserBySub = deps.findUserBySub ?? defaultFindUserBySub;

  return async (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const token = extractBearerToken(req.headers.authorization);
      const identity = await verifier.verifyAccessToken(token);
      req.auth = identity;

      if (!checkDatabaseReady()) {
        throw new ApiError(
          503,
          "Database service is currently unavailable.",
          "DATABASE_UNAVAILABLE"
        );
      }

      const user = await findUserBySub(identity.cognitoSub);
      if (!user) {
        throw new ApiError(
          403,
          "User profile is not synchronized. Call /api/v1/auth/me first.",
          "USER_PROFILE_NOT_FOUND"
        );
      }

      if (user.accountStatus === "suspended") {
        throw new ApiError(
          403,
          "Account is suspended. Contact platform administration.",
          "ACCOUNT_SUSPENDED"
        );
      }

      req.user = user;
      next();
    } catch (error: unknown) {
      next(error);
    }
  };
}

/**
 * Authorizes requests only when `req.user` holds one of the allowed roles.
 * Must be used after `requireAuth()`.
 */
export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(
        new ApiError(
          401,
          "Authentication is required.",
          "AUTH_REQUIRED"
        )
      );
      return;
    }

    if (req.user.accountStatus === "suspended") {
      next(
        new ApiError(
          403,
          "Account is suspended. Contact platform administration.",
          "ACCOUNT_SUSPENDED"
        )
      );
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new ApiError(
          403,
          "You do not have permission to access this resource.",
          "FORBIDDEN"
        )
      );
      return;
    }

    next();
  };
}

export const verifyCognitoToken: RequestHandler = createVerifyCognitoToken();

export function requireAuth(): RequestHandler {
  return createRequireAuth();
}
