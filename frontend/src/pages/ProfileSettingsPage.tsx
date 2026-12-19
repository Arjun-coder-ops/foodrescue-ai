import { useState, type FormEvent } from "react";
import { updatePassword, updateUserAttributes } from "aws-amplify/auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { PageIntro } from "@/components/workspace";
import { useAuth } from "@/app/auth/AuthProvider";

function messageFromError(error: unknown) {
  if (error instanceof Error) return error.message;
  return "The account update could not be completed.";
}

export function ProfileSettingsPage() {
  const { user, refresh } = useAuth();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("displayName") ?? "").trim();
    if (!name) {
      setProfileError("Enter a display name.");
      return;
    }

    setSavingProfile(true);
    setProfileError("");
    setProfileNotice("");

    try {
      await updateUserAttributes({ userAttributes: { name: name.trim() } });
      await refresh();
      setProfileNotice("Your display name was updated.");
    } catch (error) {
      setProfileError(messageFromError(error));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword !== confirmation) {
      setPasswordError("The new passwords do not match.");
      return;
    }

    setSavingPassword(true);
    setPasswordError("");
    setPasswordNotice("");
    try {
      await updatePassword({ oldPassword, newPassword });
      setOldPassword("");
      setNewPassword("");
      setConfirmation("");
      setPasswordNotice("Your password was changed.");
    } catch (error) {
      setPasswordError(messageFromError(error));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <>
      <PageIntro
        title="Profile settings"
        description="Manage the account details attached to your invitation."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Personal details</CardTitle>
            <CardDescription>
              Your email and workspace role are managed by your coordinator.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={saveProfile}>
              {profileError ? (
                <Alert variant="destructive">
                  <AlertDescription>{profileError}</AlertDescription>
                </Alert>
              ) : null}
              {profileNotice ? (
                <Alert variant="success">
                  <AlertDescription>{profileNotice}</AlertDescription>
                </Alert>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="profile-name">Display name</Label>
                <Input
                  key={user?.name ?? ""}
                  id="profile-name"
                  name="displayName"
                  autoComplete="name"
                  defaultValue={user?.name ?? ""}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-email">Email</Label>
                <Input
                  id="profile-email"
                  type="email"
                  value={user?.email ?? ""}
                  readOnly
                  aria-describedby="profile-email-note"
                />
                <p id="profile-email-note" className="text-xs text-muted-foreground">
                  Contact your coordinator to change this address.
                </p>
              </div>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? "Saving" : "Save profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
            <CardDescription>
              Use your current password and choose a new one.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={savePassword}>
              {passwordError ? (
                <Alert variant="destructive">
                  <AlertDescription>{passwordError}</AlertDescription>
                </Alert>
              ) : null}
              {passwordNotice ? (
                <Alert variant="success">
                  <AlertDescription>{passwordNotice}</AlertDescription>
                </Alert>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="current-password">Current password</Label>
                <PasswordInput
                  id="current-password"
                  autoComplete="current-password"
                  value={oldPassword}
                  onChange={(event) => setOldPassword(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">New password</Label>
                <PasswordInput
                  id="new-password"
                  autoComplete="new-password"
                  minLength={8}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-new-password">Confirm new password</Label>
                <PasswordInput
                  id="confirm-new-password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={savingPassword}>
                {savingPassword ? "Updating" : "Change password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
