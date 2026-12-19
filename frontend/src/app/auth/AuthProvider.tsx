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
  getAuthenticatedProfile,
  isCognitoConfigured,
  type AuthenticatedProfile,
} from "./cognito";

export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "unconfigured"
  | "error";

interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedProfile | null;
  error: string | null;
  refresh: () => Promise<AuthenticatedProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "The account session could not be checked.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(
    isCognitoConfigured ? "loading" : "unconfigured",
  );
  const [user, setUser] = useState<AuthenticatedProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(false);

  const applyProfile = useCallback((profile: AuthenticatedProfile | null) => {
    if (!mountedRef.current) return;
    setUser(profile);
    setError(null);
    setStatus(profile ? "authenticated" : "unauthenticated");
  }, []);

  const applyError = useCallback((caught: unknown) => {
    if (!mountedRef.current) return;
    setUser(null);
    setError(errorMessage(caught));
    setStatus("error");
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      const profile = await getAuthenticatedProfile();
      applyProfile(profile);
      return profile;
    } catch (caught) {
      applyError(caught);
      return null;
    }
  }, [applyError, applyProfile]);

  const refresh = useCallback(async () => {
    if (!isCognitoConfigured) {
      setUser(null);
      setError(null);
      setStatus("unconfigured");
      return null;
    }

    setStatus("loading");
    return loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    mountedRef.current = true;
    if (isCognitoConfigured) {
      void getAuthenticatedProfile().then(applyProfile).catch(applyError);
    }

    return () => {
      mountedRef.current = false;
    };
  }, [applyError, applyProfile]);

  const value = useMemo(
    () => ({ status, user, error, refresh }),
    [error, refresh, status, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
