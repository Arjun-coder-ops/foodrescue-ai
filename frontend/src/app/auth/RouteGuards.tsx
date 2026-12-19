import type { ReactNode } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { signOut } from "aws-amplify/auth";
import { useAuth } from "./AuthProvider";
import { workspacePathForRole } from "./access";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import type { UserRole } from "@/types";

export function RequireAuth() {
  const { status, user, error } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className="flex min-h-svh items-center justify-center gap-3 text-muted-foreground">
        <Spinner aria-hidden="true" />
        <span role="status">Checking your account</span>
      </div>
    );
  }

  if (status === "unconfigured") {
    return <Navigate to="/auth/sign-in?setup=required" replace />;
  }

  if (status === "unauthenticated") {
    return <Navigate to="/auth/sign-in" state={{ from: location }} replace />;
  }

  if (status === "error") {
    return (
      <GuardMessage
        title="Account check failed"
        message={error ?? "The account session could not be checked. Try again."}
      />
    );
  }

  if (!user?.role) {
    return <UnassignedRoleMessage />;
  }

  return <Outlet />;
}

export function RequireRole({
  roles,
  children,
}: {
  roles: UserRole[];
  children: ReactNode;
}) {
  const { user } = useAuth();

  if (user?.role && roles.includes(user.role)) return children;
  if (user?.role) {
    return <Navigate to={workspacePathForRole(user.role)} replace />;
  }
  return <UnassignedRoleMessage />;
}

function GuardMessage({ title, message }: { title: string; message: string }) {
  const { refresh } = useAuth();
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
          <Button onClick={() => void refresh()}>Try again</Button>
          <Link className="ml-3 text-sm text-primary underline" to="/auth/sign-in">
            Return to sign in
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}

function UnassignedRoleMessage() {
  const handleSignOut = async () => {
    await signOut();
    window.location.assign("/");
  };

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>Workspace access is not assigned</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Ask your FoodRescue coordinator to add your account to the correct
            Cognito group. Roles cannot be chosen or changed here.
          </p>
          <Button onClick={() => void handleSignOut()}>Sign out</Button>
        </CardContent>
      </Card>
    </main>
  );
}
