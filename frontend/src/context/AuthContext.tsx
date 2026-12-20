import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AuthApiError,
  defaultAuthApiClient,
  type AuthApiClient,
} from "@/services/auth-api";
import {
  CognitoAuthError,
  defaultCognitoAuthService,
  type CognitoAuthService,
  type CognitoSignUpResult,
} from "@/services/cognito-auth";
import type {
  AuthStatus,
  AuthenticatedUserProfile,
} from "@/types/auth";

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedUserProfile | null;
  authError: string | null;
  isCognitoConfigured: boolean;
  missingCognitoVars: readonly string[];
  cognitoConfigError: string | null;
  signIn: (params: {
    email: string;
    password: string;
  }) => Promise<AuthenticatedUserProfile>;
  registerDonor: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<CognitoSignUpResult>;
  confirmRegistration: (params: {
    email: string;
    code: string;
  }) => Promise<void>;
  resendVerificationCode: (email: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<AuthenticatedUserProfile | null>;
  getAccessToken: () => Promise<string | null>;
  clearAuthError: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  readonly children: ReactNode;
  readonly cognitoService?: CognitoAuthService;
  readonly authApiClient?: AuthApiClient;
}

function toUserFacingAuthMessage(error: unknown): string {
  if (error instanceof CognitoAuthError || error instanceof AuthApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Authentication failed. Please try again.";
}

export function AuthProvider({
  children,
  cognitoService = defaultCognitoAuthService,
  authApiClient = defaultAuthApiClient,
}: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthenticatedUserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const authEpochRef = useRef(0);
  const mountedRef = useRef(true);
  const inFlightRestoreRef =
    useRef<Promise<AuthenticatedUserProfile | null> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncWithBackendProfile = useCallback(
    async (
      accessToken: string,
      epoch: number
    ): Promise<AuthenticatedUserProfile> => {
      const profile = await authApiClient.fetchCurrentUser(accessToken);

      if (!mountedRef.current || epoch !== authEpochRef.current) {
        return profile;
      }

      if (profile.accountStatus === "suspended") {
        await cognitoService.signOut();
        if (mountedRef.current && epoch === authEpochRef.current) {
          setUser(null);
          setStatus("suspended");
          const msg =
            "Your account is suspended. Contact platform administration for assistance.";
          setAuthError(msg);
        }
        throw new AuthApiError(
          403,
          "ACCOUNT_SUSPENDED",
          "Your account is suspended. Contact platform administration for assistance."
        );
      }

      setUser(profile);
      setStatus("authenticated");
      setAuthError(null);
      return profile;
    },
    [authApiClient, cognitoService]
  );

  const executeRestoreSession = useCallback(
    async (showLoading: boolean): Promise<AuthenticatedUserProfile | null> => {
      if (inFlightRestoreRef.current) {
        return inFlightRestoreRef.current;
      }

      const epoch = ++authEpochRef.current;
      if (showLoading && mountedRef.current) {
        setStatus("loading");
      }

      const promise = (async (): Promise<AuthenticatedUserProfile | null> => {
        try {
          const session = await cognitoService.restoreSession();
          if (!mountedRef.current || epoch !== authEpochRef.current) {
            return null;
          }
          if (!session) {
            setUser(null);
            setStatus("unauthenticated");
            return null;
          }

          return await syncWithBackendProfile(session.accessToken, epoch);
        } catch (error: unknown) {
          if (!mountedRef.current || epoch !== authEpochRef.current) {
            return null;
          }
          if (
            error instanceof AuthApiError &&
            error.code === "ACCOUNT_SUSPENDED"
          ) {
            return null;
          }
          if (error instanceof AuthApiError && error.status === 401) {
            await cognitoService.signOut();
            if (mountedRef.current && epoch === authEpochRef.current) {
              setUser(null);
              setStatus("unauthenticated");
              setAuthError("Your session has expired. Please sign in again.");
            }
            return null;
          }

          setUser(null);
          setStatus("unauthenticated");
          setAuthError(toUserFacingAuthMessage(error));
          return null;
        } finally {
          if (epoch === authEpochRef.current) {
            inFlightRestoreRef.current = null;
          }
        }
      })();

      inFlightRestoreRef.current = promise;
      return promise;
    },
    [cognitoService, syncWithBackendProfile]
  );

  const restoreSession = useCallback(
    () => executeRestoreSession(true),
    [executeRestoreSession]
  );

  useEffect(() => {
    void executeRestoreSession(false);
  }, [executeRestoreSession]);

  const signIn = useCallback(
    async (params: {
      email: string;
      password: string;
    }): Promise<AuthenticatedUserProfile> => {
      inFlightRestoreRef.current = null;
      const epoch = ++authEpochRef.current;
      setAuthError(null);
      try {
        const session = await cognitoService.signIn(params);
        if (epoch !== authEpochRef.current) {
          throw new CognitoAuthError(
            "SESSION_EXPIRED",
            "Sign-in was superseded by another authentication action."
          );
        }
        return await syncWithBackendProfile(session.accessToken, epoch);
      } catch (error: unknown) {
        if (mountedRef.current && epoch === authEpochRef.current) {
          const message = toUserFacingAuthMessage(error);
          if (
            error instanceof AuthApiError &&
            error.code === "ACCOUNT_SUSPENDED"
          ) {
            setStatus("suspended");
          } else {
            setStatus("unauthenticated");
          }
          setUser(null);
          setAuthError(message);
        }
        throw error;
      }
    },
    [cognitoService, syncWithBackendProfile]
  );

  const registerDonor = useCallback(
    async (params: {
      fullName: string;
      email: string;
      password: string;
    }): Promise<CognitoSignUpResult> => {
      setAuthError(null);
      try {
        return await cognitoService.signUp(params);
      } catch (error: unknown) {
        setAuthError(toUserFacingAuthMessage(error));
        throw error;
      }
    },
    [cognitoService]
  );

  const confirmRegistration = useCallback(
    async (params: { email: string; code: string }): Promise<void> => {
      setAuthError(null);
      try {
        await cognitoService.confirmSignUp(params);
      } catch (error: unknown) {
        setAuthError(toUserFacingAuthMessage(error));
        throw error;
      }
    },
    [cognitoService]
  );

  const resendVerificationCode = useCallback(
    async (email: string): Promise<string | null> => {
      setAuthError(null);
      try {
        return await cognitoService.resendConfirmationCode(email);
      } catch (error: unknown) {
        setAuthError(toUserFacingAuthMessage(error));
        throw error;
      }
    },
    [cognitoService]
  );

  const signOut = useCallback(async (): Promise<void> => {
    inFlightRestoreRef.current = null;
    authEpochRef.current += 1;
    setUser(null);
    setStatus("unauthenticated");
    setAuthError(null);
    await cognitoService.signOut();
  }, [cognitoService]);

  const getAccessToken = useCallback(async (): Promise<string | null> => {
    const epoch = authEpochRef.current;
    const token = await cognitoService.getAccessToken();
    if (epoch !== authEpochRef.current) {
      return null;
    }
    if (!token && status === "authenticated" && mountedRef.current) {
      setUser(null);
      setStatus("unauthenticated");
      setAuthError("Your session has expired. Please sign in again.");
    }
    return token;
  }, [cognitoService, status]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      authError,
      isCognitoConfigured: cognitoService.isConfigured(),
      missingCognitoVars: cognitoService.getMissingConfigVars(),
      cognitoConfigError: cognitoService.getConfigError(),
      signIn,
      registerDonor,
      confirmRegistration,
      resendVerificationCode,
      signOut,
      refreshSession: restoreSession,
      getAccessToken,
      clearAuthError,
    }),
    [
      status,
      user,
      authError,
      cognitoService,
      signIn,
      registerDonor,
      confirmRegistration,
      resendVerificationCode,
      signOut,
      restoreSession,
      getAccessToken,
      clearAuthError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
