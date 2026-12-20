import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  KeyRound,
  Leaf,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { LinkButton } from "@/components/common";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { CognitoAuthError } from "@/services/cognito-auth";
import { getDefaultRouteForRole } from "@/types/auth";

export function SignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    status,
    authError,
    isCognitoConfigured,
    missingCognitoVars,
    cognitoConfigError,
    signIn,
    confirmRegistration,
    resendVerificationCode,
    clearAuthError,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fromState = (location.state as { from?: string } | null)?.from;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (!isCognitoConfigured) {
      setLocalError(
        cognitoConfigError ??
          "Amazon Cognito environment variables are not configured."
      );
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setLocalError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setLocalError("Enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const profile = await signIn({ email: email.trim(), password });
      toast.success(`Signed in as ${profile.fullName} (${profile.role})`);
      const target =
        fromState && fromState.startsWith("/") && fromState !== "/auth/sign-in"
          ? fromState
          : getDefaultRouteForRole(profile.role);
      navigate(target, { replace: true });
    } catch (error: unknown) {
      if (
        error instanceof CognitoAuthError &&
        error.code === "USER_NOT_CONFIRMED"
      ) {
        setNeedsConfirmation(true);
      }
      setLocalError(
        error instanceof Error ? error.message : "Unable to sign in."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCode = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (!verificationCode.trim()) {
      setLocalError("Enter the 6-digit verification code sent to your email.");
      return;
    }

    setSubmitting(true);
    try {
      await confirmRegistration({
        email: email.trim(),
        code: verificationCode.trim(),
      });
      setNeedsConfirmation(false);
      setVerificationCode("");
      toast.success("Email verified. Signing in...");
      const profile = await signIn({ email: email.trim(), password });
      navigate(getDefaultRouteForRole(profile.role), { replace: true });
    } catch (error: unknown) {
      setLocalError(
        error instanceof Error
          ? error.message
          : "Verification failed. Check your code and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setLocalError(null);
    try {
      const destination = await resendVerificationCode(email.trim());
      toast.success(
        `Verification code resent${destination ? ` to ${destination}` : ""}.`
      );
    } catch (error: unknown) {
      setLocalError(
        error instanceof Error
          ? error.message
          : "Unable to resend verification code."
      );
    }
  };

  const activeError = localError ?? authError;

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-ivory px-4 py-12 text-charcoal">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-charcoal">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest text-ivory">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-semibold">
              FoodRescue AI
            </span>
          </Link>
          <LinkButton to="/" variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </LinkButton>
        </div>

        <Card>
          <CardHeader className="space-y-2">
            <Badge variant="secondary" className="w-fit">
              Amazon Cognito Authentication
            </Badge>
            <CardTitle className="font-display text-2xl font-medium">
              Sign in to FoodRescue AI
            </CardTitle>
            <CardDescription>
              Sign in with your Cognito account. Your application role and
              organization status are loaded securely from the backend.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {!isCognitoConfigured ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>Cognito configuration missing</AlertTitle>
                <AlertDescription>
                  Configure {missingCognitoVars.join(", ")} in{" "}
                  <code>frontend/.env</code> to enable sign-in.
                </AlertDescription>
              </Alert>
            ) : null}

            {status === "suspended" ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>Account suspended</AlertTitle>
                <AlertDescription>
                  This FoodRescue AI account is suspended and cannot access
                  workspace operations.
                </AlertDescription>
              </Alert>
            ) : null}

            {needsConfirmation ? (
              <form onSubmit={handleConfirmCode} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-code">
                    Email verification code
                  </Label>
                  <Input
                    id="confirm-code"
                    type="text"
                    inputMode="numeric"
                    value={verificationCode}
                    onChange={(e) => {
                      setVerificationCode(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="123456"
                    autoComplete="one-time-code"
                  />
                </div>

                {activeError ? (
                  <p className="text-xs font-medium text-destructive" role="alert">
                    {activeError}
                  </p>
                ) : null}

                <div className="flex flex-col gap-2">
                  <Button type="submit" disabled={submitting} className="w-full">
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Verify email &amp; sign in</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting}
                    onClick={handleResend}
                    className="w-full"
                  >
                    Resend verification code
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="signin-email">Email address</Label>
                  <Input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="name@organization.org"
                    disabled={submitting}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signin-password">Password</Label>
                  <Input
                    id="signin-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="Enter your password"
                    disabled={submitting}
                  />
                </div>

                {activeError ? (
                  <p className="text-xs font-medium text-destructive" role="alert">
                    {activeError}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitting || !isCognitoConfigured}
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Sign in with Cognito</span>
                </Button>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-emerald"
                      aria-hidden="true"
                    />
                    <span>Verified via Cognito access token</span>
                  </span>
                  <Link
                    to="/get-started"
                    className="font-medium text-forest hover:underline"
                  >
                    Create donor account
                  </Link>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
