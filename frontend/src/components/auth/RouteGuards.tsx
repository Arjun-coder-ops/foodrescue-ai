import { Navigate, Outlet, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { LinkButton } from "@/components/common";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import {
  getDefaultRouteForRole,
  type BackendUserRole,
} from "@/types/auth";

export function AuthSessionSkeleton() {
  return (
    <div
      className="mx-auto flex min-h-svh w-full max-w-4xl flex-col justify-center gap-4 px-6 py-12"
      aria-label="Restoring authenticated session"
    >
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}

export function RequireAuth() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <AuthSessionSkeleton />;
  }

  if (status !== "authenticated" || !user) {
    return (
      <Navigate
        to="/auth/sign-in"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
}

export interface RequireRoleProps {
  readonly allowedRoles: readonly BackendUserRole[];
}

export function RequireRole({ allowedRoles }: RequireRoleProps) {
  const { status, user } = useAuth();

  if (status === "loading") {
    return <AuthSessionSkeleton />;
  }

  if (status !== "authenticated" || !user) {
    return <Navigate to="/auth/sign-in" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const defaultRoute = getDefaultRouteForRole(user.role);
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader className="space-y-2">
          <div className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <CardTitle className="text-lg">
              Access Restricted for Current Role
            </CardTitle>
          </div>
          <CardDescription>
            Your verified backend role ({user.role}) does not have permission to
            open this workspace route.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <LinkButton to={defaultRoute}>
            Go to your workspace
          </LinkButton>
          <LinkButton to="/overview" variant="outline">
            Operations Overview
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  return <Outlet />;
}

export function RequireVerifiedNgo() {
  const { status, user } = useAuth();

  if (status === "loading") {
    return <AuthSessionSkeleton />;
  }

  if (status !== "authenticated" || !user) {
    return <Navigate to="/auth/sign-in" replace />;
  }

  if (user.role === "ngo" && user.ngoVerificationStatus !== "verified") {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader className="space-y-2">
          <div className="flex items-center gap-2 text-warning">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <CardTitle className="text-lg">
              Verified NGO Status Required
            </CardTitle>
          </div>
          <CardDescription>
            Your NGO account status is currently{" "}
            <strong>{user.ngoVerificationStatus}</strong>. Accepting offers or
            dispatching rescues is restricted until an administrator approves
            your NGO verification.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <LinkButton to="/ngo">Return to NGO Verification &amp; Profile</LinkButton>
          <LinkButton to="/overview" variant="outline">
            Operations Overview
          </LinkButton>
        </CardContent>
      </Card>
    );
  }

  return <Outlet />;
}

export function RedirectIfAuthenticated({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  const { status, user } = useAuth();

  if (status === "loading") {
    return <AuthSessionSkeleton />;
  }

  if (status === "authenticated" && user) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  return <>{children}</>;
}
