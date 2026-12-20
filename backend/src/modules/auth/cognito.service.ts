import { CognitoJwtVerifier } from "aws-jwt-verify";
import { JwtBaseError, JwtExpiredError } from "aws-jwt-verify/error";
import { env, type CognitoEnvConfig } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import type {
  CognitoTokenVerifier,
  VerifiedCognitoIdentity,
} from "./auth.types.js";

function readStringClaim(
  payload: Record<string, unknown>,
  key: string
): string | null {
  const value = payload[key];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function extractNameClaim(payload: Record<string, unknown>): string | null {
  const fullName = readStringClaim(payload, "name");
  if (fullName) return fullName;

  const givenName = readStringClaim(payload, "given_name");
  const familyName = readStringClaim(payload, "family_name");
  if (givenName && familyName) return `${givenName} ${familyName}`;
  if (givenName) return givenName;
  if (familyName) return familyName;

  return null;
}

function extractEmailClaim(
  payload: Record<string, unknown>,
  username: string | null
): string | null {
  const email = readStringClaim(payload, "email");
  if (email) return email.toLowerCase();

  if (username && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username)) {
    return username.toLowerCase();
  }

  return null;
}

export function createCognitoTokenVerifier(
  config: CognitoEnvConfig = env.cognito
): CognitoTokenVerifier {
  let cachedVerifier: ReturnType<
    typeof CognitoJwtVerifier.create<{
      userPoolId: string;
      tokenUse: "access";
      clientId: string;
    }>
  > | null = null;

  function getVerifier() {
    if (!config.isConfigured || !config.userPoolId || !config.clientId) {
      throw new ApiError(
        503,
        "Authentication service is not configured. Set AWS_REGION, COGNITO_USER_POOL_ID, and COGNITO_CLIENT_ID.",
        "AUTH_SERVICE_UNAVAILABLE"
      );
    }

    if (!cachedVerifier) {
      cachedVerifier = CognitoJwtVerifier.create({
        userPoolId: config.userPoolId,
        tokenUse: "access",
        clientId: config.clientId,
      });
    }

    return cachedVerifier;
  }

  return {
    async verifyAccessToken(token: string): Promise<VerifiedCognitoIdentity> {
      const verifier = getVerifier();

      try {
        const payload = await verifier.verify(token);
        const rawPayload = payload as unknown as Record<string, unknown>;

        const cognitoSub = readStringClaim(rawPayload, "sub");
        if (!cognitoSub) {
          throw new ApiError(
            401,
            "Authentication token is missing subject claim.",
            "AUTH_INVALID_TOKEN"
          );
        }

        const username =
          readStringClaim(rawPayload, "username") ??
          readStringClaim(rawPayload, "cognito:username");
        const email = extractEmailClaim(rawPayload, username);
        const fullName = extractNameClaim(rawPayload);
        const rawScope = readStringClaim(rawPayload, "scope");
        const scope = rawScope ? rawScope.split(/\s+/).filter(Boolean) : [];

        return {
          cognitoSub,
          email,
          fullName,
          username,
          tokenUse: "access",
          scope,
        };
      } catch (error: unknown) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (error instanceof JwtExpiredError) {
          throw new ApiError(
            401,
            "Authentication token has expired.",
            "AUTH_TOKEN_EXPIRED"
          );
        }
        if (error instanceof JwtBaseError) {
          throw new ApiError(
            401,
            "Invalid authentication token.",
            "AUTH_INVALID_TOKEN"
          );
        }
        throw new ApiError(
          401,
          "Authentication token verification failed.",
          "AUTH_INVALID_TOKEN"
        );
      }
    },
  };
}

export const defaultCognitoVerifier: CognitoTokenVerifier =
  createCognitoTokenVerifier();
