import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  confirmResetPassword,
  confirmSignIn,
  resetPassword,
  signIn,
  signOut,
} from "aws-amplify/auth";
import { ArrowLeft, Leaf, ShieldCheck } from "lucide-react";
import heroImage from "@/assets/stitch-hero-kitchen.jpg";
import { useAuth } from "@/app/auth/AuthProvider";
import { isCognitoConfigured } from "@/app/auth/cognito";
import { workspacePathForRole } from "@/app/auth/access";
import {
  getRecoveryConfirmationError,
  isRecoveryAccountUnavailable,
} from "@/app/auth/recovery-errors";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

interface SignInPageProps {
  resetPassword?: boolean;
}

function messageFromError(error: unknown) {
  if (error instanceof Error) return error.message;
  return "The request could not be completed. Try again or contact your coordinator.";
}

export function SignInPage({ resetPassword: isResetPage = false }: SignInPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refresh } = useAuth();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [needsNewPassword, setNeedsNewPassword] = useState(false);
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    searchParams.get("reset") === "complete"
      ? "Password updated. Sign in with your new password."
      : "",
  );

  const finishSignIn = async () => {
    const profile = await refresh();
    if (!profile?.role) {
      await signOut();
      await refresh();
      setError("Your account has no assigned workspace. Contact your FoodRescue coordinator.");
      return;
    }
    navigate(workspacePathForRole(profile.role), { replace: true });
  };

  const submitSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await signIn({ username: email.trim(), password });
      if (result.nextStep.signInStep === "DONE") {
        await finishSignIn();
      } else if (
        result.nextStep.signInStep === "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED"
      ) {
        setNeedsNewPassword(true);
      } else if (result.nextStep.signInStep === "RESET_PASSWORD") {
        navigate(`/auth/reset-password?email=${encodeURIComponent(email.trim())}`);
      } else {
        setError(
          "This account requires an additional sign-in step that is not enabled here. Contact your coordinator.",
        );
      }
    } catch (caught) {
      setError(messageFromError(caught));
    } finally {
      setBusy(false);
    }
  };

  const submitNewPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword !== confirmation) {
      setError("The new passwords do not match.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const result = await confirmSignIn({ challengeResponse: newPassword });
      if (result.nextStep.signInStep !== "DONE") {
        setError("The account still requires another sign-in step. Contact your coordinator.");
        return;
      }
      await finishSignIn();
    } catch (caught) {
      setError(messageFromError(caught));
    } finally {
      setBusy(false);
    }
  };

  const requestResetCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await resetPassword({ username: email.trim() });
      if (result.nextStep.resetPasswordStep !== "CONFIRM_RESET_PASSWORD_WITH_CODE") {
        setError("Password recovery could not be started. Contact your coordinator.");
        return;
      }
      setResetCodeSent(true);
      setNotice("A recovery code was sent if this account is eligible.");
    } catch (caught) {
      if (isRecoveryAccountUnavailable(caught)) {
        setResetCodeSent(true);
        setNotice("A recovery code was sent if this account is eligible.");
      } else {
        setError(messageFromError(caught));
      }
    } finally {
      setBusy(false);
    }
  };

  const completePasswordReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword !== confirmation) {
      setError("The new passwords do not match.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await confirmResetPassword({
        username: email.trim(),
        confirmationCode: resetCode.trim(),
        newPassword,
      });
      navigate("/auth/sign-in?reset=complete", { replace: true });
    } catch (caught) {
      setError(getRecoveryConfirmationError(caught));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = isResetPage
    ? resetCodeSent
      ? completePasswordReset
      : requestResetCode
    : needsNewPassword
      ? submitNewPassword
      : submitSignIn;

  const title = isResetPage
    ? resetCodeSent
      ? "Choose a new password"
      : "Reset your password"
    : needsNewPassword
      ? "Set a new password"
      : "Welcome back";

  return (
    <main className="min-h-svh bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.9fr)]">
      <section className="relative min-h-52 overflow-hidden bg-charcoal text-primary-foreground lg:min-h-svh">
        <img
          src={heroImage}
          alt="A community kitchen preparing meals together"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-charcoal/65" />
        <div className="relative flex min-h-52 flex-col justify-between p-6 sm:p-10 lg:min-h-svh lg:p-14">
          <Link to="/" className="inline-flex w-fit items-center gap-2 rounded-md text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Leaf className="h-4 w-4" aria-hidden="true" />
            FoodRescue AI
          </Link>
          <div className="max-w-xl py-8">
            <h1 className="font-display text-3xl font-medium leading-tight sm:text-4xl lg:text-5xl">
              Good food moves together.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-primary-foreground/90 sm:text-base">
              Sign in to coordinate safe, accountable food handoffs.
            </p>
          </div>
          <p className="hidden items-center gap-2 text-sm text-primary-foreground/80 lg:flex">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Access is managed by your organization.
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md space-y-6">
          <Link
            to={isResetPage ? "/auth/sign-in" : "/"}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {isResetPage ? "Back to sign in" : "Back to home"}
          </Link>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-3xl font-medium">
                {title}
              </CardTitle>
              <CardDescription>
                {isResetPage
                  ? "Use the email address linked to your invitation."
                  : needsNewPassword
                    ? "Your temporary password must be replaced before entering your workspace."
                    : "Use the account details provided by your coordinator."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!isCognitoConfigured ? (
                <Alert variant="warning">
                  <AlertDescription>
                    Cognito is not configured. Add your user-pool ID and app-client ID to the local frontend environment, then restart Vite.
                  </AlertDescription>
                </Alert>
              ) : (
                <form className="space-y-4" onSubmit={handleSubmit}>
                  {error ? (
                    <Alert variant="destructive">
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  ) : null}
                  {notice ? (
                    <Alert variant="info">
                      <AlertDescription>{notice}</AlertDescription>
                    </Alert>
                  ) : null}

                  {!needsNewPassword && (
                    <div className="space-y-2">
                      <Label htmlFor="sign-in-email">Email</Label>
                      <Input
                        id="sign-in-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                      />
                    </div>
                  )}

                  {!isResetPage && !needsNewPassword && (
                    <div className="space-y-2">
                      <Label htmlFor="sign-in-password">Password</Label>
                      <PasswordInput
                        id="sign-in-password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                      />
                    </div>
                  )}

                  {(needsNewPassword || (isResetPage && resetCodeSent)) && (
                    <>
                      {isResetPage && (
                        <div className="space-y-2">
                          <Label htmlFor="reset-code">Recovery code</Label>
                          <Input
                            id="reset-code"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            value={resetCode}
                            onChange={(event) => setResetCode(event.target.value)}
                            required
                          />
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label htmlFor="new-password">New password</Label>
                        <PasswordInput
                          id="new-password"
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                          minLength={8}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirm-password">Confirm new password</Label>
                        <PasswordInput
                          id="confirm-password"
                          autoComplete="new-password"
                          value={confirmation}
                          onChange={(event) => setConfirmation(event.target.value)}
                          minLength={8}
                          required
                        />
                      </div>
                    </>
                  )}

                  <Button className="w-full" type="submit" disabled={busy}>
                    {busy
                      ? "Please wait"
                      : isResetPage
                        ? resetCodeSent
                          ? "Save new password"
                          : "Send recovery code"
                        : needsNewPassword
                          ? "Set password and continue"
                          : "Sign in"}
                  </Button>

                  {!isResetPage && !needsNewPassword ? (
                    <Link
                      to="/auth/reset-password"
                      className="block text-center text-sm text-primary underline-offset-4 hover:underline"
                    >
                      Forgot password?
                    </Link>
                  ) : null}
                </form>
              )}
            </CardContent>
          </Card>

          <p className="text-center text-sm text-muted-foreground">
            Need an account?{" "}
            <Link to="/get-started" className="text-primary underline-offset-4 hover:underline">
              Ask for an invitation
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
