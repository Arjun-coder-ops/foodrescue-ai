import {
  CognitoAuthError as SdkCognitoAuthError,
  createCognitoAuth,
} from "amazon-cognito-identity-js";
import { frontendEnv, type FrontendEnvConfig } from "@/config/env";

export type CognitoAuthErrorCode =
  | "COGNITO_NOT_CONFIGURED"
  | "INVALID_CREDENTIALS"
  | "USER_NOT_CONFIRMED"
  | "USER_DISABLED"
  | "USERNAME_EXISTS"
  | "INVALID_PASSWORD"
  | "CODE_MISMATCH"
  | "EXPIRED_CODE"
  | "NEW_PASSWORD_REQUIRED"
  | "TOO_MANY_REQUESTS"
  | "SESSION_EXPIRED"
  | "AUTH_FAILED";

export class CognitoAuthError extends Error {
  readonly code: CognitoAuthErrorCode;

  constructor(code: CognitoAuthErrorCode, message: string) {
    super(message);
    this.name = "CognitoAuthError";
    this.code = code;
  }
}

export interface CognitoTokenSession {
  accessToken: string;
  expiresAtMs: number;
}

export interface CognitoSignUpResult {
  userConfirmed: boolean;
  destination: string | null;
}

export interface CognitoSdkAdapter {
  signIn(params: { email: string; password: string }): Promise<CognitoTokenSession>;
  signUp(params: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<CognitoSignUpResult>;
  confirmSignUp(params: { email: string; code: string }): Promise<void>;
  resendConfirmationCode(email: string): Promise<string | null>;
  restoreSession(): Promise<CognitoTokenSession | null>;
  signOut(): void | Promise<void>;
}

export interface CognitoAuthService {
  isConfigured(): boolean;
  getMissingConfigVars(): readonly string[];
  getConfigError(): string | null;
  signIn(params: { email: string; password: string }): Promise<CognitoTokenSession>;
  signUp(params: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<CognitoSignUpResult>;
  confirmSignUp(params: { email: string; code: string }): Promise<void>;
  resendConfirmationCode(email: string): Promise<string | null>;
  restoreSession(): Promise<CognitoTokenSession | null>;
  getAccessToken(): Promise<string | null>;
  signOut(): Promise<void>;
}

function mapCognitoSdkError(error: unknown): CognitoAuthError {
  if (error instanceof CognitoAuthError) {
    return error;
  }
  const errObj =
    error && typeof error === "object"
      ? (error as { name?: string; message?: string })
      : {};
  const sdkName =
    error instanceof SdkCognitoAuthError
      ? error.name
      : (errObj.name ?? "");
  const rawMessage = errObj.message ?? "Authentication request failed.";

  switch (sdkName) {
    case "NotAuthorizedException":
      if (rawMessage.toLowerCase().includes("disabled")) {
        return new CognitoAuthError(
          "USER_DISABLED",
          "This Cognito account has been disabled."
        );
      }
      return new CognitoAuthError(
        "INVALID_CREDENTIALS",
        "Incorrect email or password."
      );
    case "UserNotFoundException":
    case "EmptySignInPassword":
      return new CognitoAuthError(
        "INVALID_CREDENTIALS",
        "Incorrect email or password."
      );
    case "UserNotConfirmedException":
      return new CognitoAuthError(
        "USER_NOT_CONFIRMED",
        "Your email address has not been verified yet. Enter your confirmation code to continue."
      );
    case "UsernameExistsException":
      return new CognitoAuthError(
        "USERNAME_EXISTS",
        "An account with this email address already exists."
      );
    case "InvalidPasswordException":
      return new CognitoAuthError("INVALID_PASSWORD", rawMessage);
    case "CodeMismatchException":
      return new CognitoAuthError(
        "CODE_MISMATCH",
        "The verification code entered is invalid."
      );
    case "ExpiredCodeException":
      return new CognitoAuthError(
        "EXPIRED_CODE",
        "The verification code has expired. Request a new code."
      );
    case "PasswordResetRequiredException":
      return new CognitoAuthError(
        "NEW_PASSWORD_REQUIRED",
        "A password reset is required before signing in."
      );
    case "TooManyRequestsException":
    case "LimitExceededException":
    case "TooManyFailedAttemptsException":
      return new CognitoAuthError(
        "TOO_MANY_REQUESTS",
        "Too many attempts. Please wait a moment before trying again."
      );
    case "TokenRefreshException":
    case "UserUnAuthenticatedException":
      return new CognitoAuthError(
        "SESSION_EXPIRED",
        "Your session has expired. Please sign in again."
      );
    default:
      return new CognitoAuthError("AUTH_FAILED", rawMessage);
  }
}

function createDefaultCognitoSdkAdapter(
  userPoolId: string,
  clientId: string,
  region: string
): CognitoSdkAdapter {
  const cognitoAuth = createCognitoAuth({
    userPoolId,
    clientId,
    region,
  });

  async function extractAccessToken(): Promise<CognitoTokenSession | null> {
    try {
      let session = await cognitoAuth.fetchAuthSession();
      let accessToken = session.tokens?.accessToken;
      if (!accessToken) {
        return null;
      }

      let expSeconds =
        typeof accessToken.payload.exp === "number"
          ? accessToken.payload.exp
          : 0;
      let expiresAtMs = expSeconds * 1000;

      if (expiresAtMs > 0 && expiresAtMs <= Date.now()) {
        session = await cognitoAuth.fetchAuthSession({ forceRefresh: true });
        accessToken = session.tokens?.accessToken;
        if (!accessToken) {
          return null;
        }
        expSeconds =
          typeof accessToken.payload.exp === "number"
            ? accessToken.payload.exp
            : 0;
        expiresAtMs = expSeconds * 1000;
        if (expiresAtMs > 0 && expiresAtMs <= Date.now()) {
          return null;
        }
      }

      return {
        accessToken: accessToken.toString(),
        expiresAtMs,
      };
    } catch {
      await cognitoAuth.signOut().catch(() => {});
      return null;
    }
  }

  return {
    async signIn({ email, password }): Promise<CognitoTokenSession> {
      const normalizedEmail = email.trim().toLowerCase();
      try {
        const result = await cognitoAuth.signIn({
          username: normalizedEmail,
          password,
          options: { authFlowType: "USER_SRP_AUTH" },
        });

        if (!result.isSignedIn) {
          switch (result.nextStep.signInStep) {
            case "CONFIRM_SIGN_UP":
              throw new CognitoAuthError(
                "USER_NOT_CONFIRMED",
                "Your email address has not been verified yet. Enter your confirmation code to continue."
              );
            case "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED":
            case "RESET_PASSWORD":
              throw new CognitoAuthError(
                "NEW_PASSWORD_REQUIRED",
                "This account requires a password update in Cognito before signing in."
              );
            default:
              throw new CognitoAuthError(
                "AUTH_FAILED",
                `Additional sign-in verification step required (${result.nextStep.signInStep}).`
              );
          }
        }

        const tokenSession = await extractAccessToken();
        if (!tokenSession) {
          throw new CognitoAuthError(
            "SESSION_EXPIRED",
            "Cognito sign-in succeeded but no valid access token was returned."
          );
        }
        return tokenSession;
      } catch (error: unknown) {
        throw mapCognitoSdkError(error);
      }
    },

    async signUp({ fullName, email, password }): Promise<CognitoSignUpResult> {
      const normalizedEmail = email.trim().toLowerCase();
      try {
        const result = await cognitoAuth.signUp({
          username: normalizedEmail,
          password,
          options: {
            userAttributes: {
              email: normalizedEmail,
              name: fullName.trim(),
            },
          },
        });

        const destination =
          result.nextStep.signUpStep === "CONFIRM_SIGN_UP"
            ? (result.nextStep.codeDeliveryDetails?.destination ??
              normalizedEmail)
            : normalizedEmail;

        return {
          userConfirmed: result.isSignUpComplete,
          destination,
        };
      } catch (error: unknown) {
        throw mapCognitoSdkError(error);
      }
    },

    async confirmSignUp({ email, code }): Promise<void> {
      const normalizedEmail = email.trim().toLowerCase();
      try {
        await cognitoAuth.confirmSignUp({
          username: normalizedEmail,
          confirmationCode: code.trim(),
        });
      } catch (error: unknown) {
        throw mapCognitoSdkError(error);
      }
    },

    async resendConfirmationCode(email: string): Promise<string | null> {
      const normalizedEmail = email.trim().toLowerCase();
      try {
        const delivery = await cognitoAuth.resendSignUpCode({
          username: normalizedEmail,
        });
        return delivery.destination ?? normalizedEmail;
      } catch (error: unknown) {
        throw mapCognitoSdkError(error);
      }
    },

    async restoreSession(): Promise<CognitoTokenSession | null> {
      const session = await extractAccessToken();
      if (!session) {
        return null;
      }
      return session;
    },

    async signOut(): Promise<void> {
      try {
        await cognitoAuth.signOut();
      } catch {
        // Local session cleanup completed even if remote revocation fails offline
      }
    },
  };
}

export function createCognitoAuthService(
  config: FrontendEnvConfig = frontendEnv,
  sdkAdapterOverride?: CognitoSdkAdapter
): CognitoAuthService {
  let cachedAdapter: CognitoSdkAdapter | null = sdkAdapterOverride ?? null;

  function requireAdapter(): CognitoSdkAdapter {
    if (cachedAdapter) {
      return cachedAdapter;
    }
    if (
      !config.isCognitoConfigured ||
      !config.cognitoUserPoolId ||
      !config.cognitoClientId ||
      !config.awsRegion
    ) {
      throw new CognitoAuthError(
        "COGNITO_NOT_CONFIGURED",
        config.cognitoConfigError ??
          "Amazon Cognito is not configured in frontend environment variables."
      );
    }

    cachedAdapter = createDefaultCognitoSdkAdapter(
      config.cognitoUserPoolId,
      config.cognitoClientId,
      config.awsRegion
    );
    return cachedAdapter;
  }

  return {
    isConfigured(): boolean {
      return Boolean(sdkAdapterOverride) || config.isCognitoConfigured;
    },

    getMissingConfigVars(): readonly string[] {
      return sdkAdapterOverride ? [] : config.missingCognitoVars;
    },

    getConfigError(): string | null {
      return sdkAdapterOverride ? null : config.cognitoConfigError;
    },

    async signIn(params) {
      return requireAdapter().signIn(params);
    },

    async signUp(params) {
      return requireAdapter().signUp(params);
    },

    async confirmSignUp(params) {
      return requireAdapter().confirmSignUp(params);
    },

    async resendConfirmationCode(email: string) {
      return requireAdapter().resendConfirmationCode(email);
    },

    async restoreSession() {
      if (!this.isConfigured()) {
        return null;
      }
      return requireAdapter().restoreSession();
    },

    async getAccessToken(): Promise<string | null> {
      const session = await this.restoreSession();
      return session?.accessToken ?? null;
    },

    async signOut(): Promise<void> {
      if (cachedAdapter) {
        await cachedAdapter.signOut();
        return;
      }
      if (
        config.isCognitoConfigured &&
        config.cognitoUserPoolId &&
        config.cognitoClientId
      ) {
        await requireAdapter().signOut();
      }
    },
  };
}

export const defaultCognitoAuthService: CognitoAuthService =
  createCognitoAuthService();
