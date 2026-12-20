import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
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
import { getDefaultRouteForRole } from "@/types/auth";

export function GetStartedPage() {
  const navigate = useNavigate();
  const {
    isCognitoConfigured,
    missingCognitoVars,
    cognitoConfigError,
    authError,
    registerDonor,
    confirmRegistration,
    resendVerificationCode,
    signIn,
    clearAuthError,
  } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [destination, setDestination] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async (event: FormEvent) => {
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

    if (fullName.trim().length < 2) {
      setLocalError("Enter your full name (at least 2 characters).");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setLocalError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setLocalError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerDonor({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });

      if (result.userConfirmed) {
        const profile = await signIn({ email: email.trim(), password });
        toast.success("Account created and signed in.");
        navigate(getDefaultRouteForRole(profile.role), { replace: true });
      } else {
        setDestination(result.destination);
        setAwaitingCode(true);
        toast.success(
          `Account created. Check ${result.destination ?? "your email"} for the verification code.`
        );
      }
    } catch (error: unknown) {
      setLocalError(
        error instanceof Error ? error.message : "Registration failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (!code.trim()) {
      setLocalError("Enter the verification code sent to your email.");
      return;
    }

    setSubmitting(true);
    try {
      await confirmRegistration({
        email: email.trim(),
        code: code.trim(),
      });
      toast.success("Email verified.");
      if (password) {
        const profile = await signIn({ email: email.trim(), password });
        navigate(getDefaultRouteForRole(profile.role), { replace: true });
      } else {
        navigate("/auth/sign-in", { replace: true });
      }
    } catch (error: unknown) {
      setLocalError(
        error instanceof Error ? error.message : "Verification failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setLocalError(null);
    try {
      const sentTo = await resendVerificationCode(email.trim());
      toast.success(
        `Verification code resent${sentTo ? ` to ${sentTo}` : ""}.`
      );
    } catch (error: unknown) {
      setLocalError(
        error instanceof Error ? error.message : "Unable to resend code."
      );
    }
  };

  const activeError = localError ?? authError;

  return (
    <div className="min-h-svh bg-ivory px-4 py-12 text-charcoal sm:px-6">
      <div className="mx-auto max-w-lg space-y-6">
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
              Cognito Registration — Default Role: Donor
            </Badge>
            <CardTitle className="font-display text-2xl font-medium">
              {awaitingCode
                ? "Verify your email address"
                : "Create your FoodRescue AI account"}
            </CardTitle>
            <CardDescription>
              {awaitingCode
                ? `Enter the confirmation code delivered to ${destination ?? email}.`
                : "New self-registered accounts start with the Donor role. NGO, Volunteer, and Admin roles are provisioned through platform governance."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {!isCognitoConfigured ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>Cognito configuration missing</AlertTitle>
                <AlertDescription>
                  Configure {missingCognitoVars.join(", ")} in{" "}
                  <code>frontend/.env</code> to enable account registration.
                </AlertDescription>
              </Alert>
            ) : null}

            {awaitingCode ? (
              <form onSubmit={handleConfirm} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-code">Confirmation code</Label>
                  <Input
                    id="reg-code"
                    type="text"
                    inputMode="numeric"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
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
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Verify &amp; continue</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting}
                    onClick={handleResend}
                    className="w-full"
                  >
                    Resend code
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-full-name">Full name</Label>
                  <Input
                    id="reg-full-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="Vikram Desai"
                    disabled={submitting}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-email">Work email</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="donor@organization.org"
                    disabled={submitting}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-password">Password</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="Minimum 8 characters"
                    disabled={submitting}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-confirm-password">Confirm password</Label>
                  <Input
                    id="reg-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="Re-enter password"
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
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Register as Food Donor</span>
                </Button>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-emerald"
                      aria-hidden="true"
                    />
                    <span>Role enforced server-side</span>
                  </span>
                  <Link
                    to="/auth/sign-in"
                    className="font-medium text-forest hover:underline"
                  >
                    Already registered? Sign in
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
