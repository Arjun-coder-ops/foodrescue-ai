import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Edit3,
  Loader2,
  MapPin,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/common";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  formatBackendApiError,
  type NgoApiClient,
} from "@/services/ngo-api";
import {
  NGO_ACCEPTED_FOOD_TYPES,
  NGO_FOOD_TYPE_LABELS,
  OPERATING_DAYS,
  OPERATING_DAY_LABELS,
  type BackendNgoAcceptedFoodType,
  type BackendOperatingDay,
  type BackendPublicNgoProfile,
  type RegisterBackendNgoInput,
} from "@/types/ngo-api";

const PHONE_REGEX = /^[+\d\s().-]{7,25}$/;
const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

interface NgoFormState {
  organizationName: string;
  registrationNumber: string;
  description: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  addressLine: string;
  city: string;
  district: string;
  state: string;
  postalCode: string;
  latitudeInput: string;
  longitudeInput: string;
  acceptedFoodTypes: BackendNgoAcceptedFoodType[];
  maxMealCapacity: string;
  openTime: string;
  closeTime: string;
  operatingDays: BackendOperatingDay[];
  isCurrentlyAccepting: boolean;
}

function emptyNgoFormState(): NgoFormState {
  return {
    organizationName: "",
    registrationNumber: "",
    description: "",
    contactPerson: "",
    contactPhone: "",
    contactEmail: "",
    addressLine: "",
    city: "",
    district: "",
    state: "",
    postalCode: "",
    latitudeInput: "",
    longitudeInput: "",
    acceptedFoodTypes: ["vegetarian"],
    maxMealCapacity: "100",
    openTime: "",
    closeTime: "",
    operatingDays: [],
    isCurrentlyAccepting: true,
  };
}

function formStateFromProfile(profile: BackendPublicNgoProfile): NgoFormState {
  const [longitude, latitude] = profile.location.coordinates;
  return {
    organizationName: profile.organizationName,
    registrationNumber: profile.registrationNumber ?? "",
    description: profile.description ?? "",
    contactPerson: profile.contactPerson,
    contactPhone: profile.contactPhone,
    contactEmail: profile.contactEmail ?? "",
    addressLine: profile.addressLine,
    city: profile.city,
    district: profile.district,
    state: profile.state,
    postalCode: profile.postalCode,
    latitudeInput: String(latitude),
    longitudeInput: String(longitude),
    acceptedFoodTypes: [...profile.acceptedFoodTypes],
    maxMealCapacity: String(profile.maxMealCapacity),
    openTime: profile.operatingHours?.open ?? "",
    closeTime: profile.operatingHours?.close ?? "",
    operatingDays: [...profile.operatingDays],
    isCurrentlyAccepting: profile.isCurrentlyAccepting,
  };
}

export function validateNgoProfileForm(
  form: NgoFormState
): { ok: true; value: RegisterBackendNgoInput } | { ok: false; error: string } {
  const orgName = form.organizationName.trim();
  const contactPerson = form.contactPerson.trim();
  const contactPhone = form.contactPhone.trim();
  const contactEmail = form.contactEmail.trim().toLowerCase();
  const addressLine = form.addressLine.trim();
  const city = form.city.trim();
  const district = form.district.trim();
  const state = form.state.trim();
  const postalCode = form.postalCode.trim();
  const lat = Number(form.latitudeInput);
  const lng = Number(form.longitudeInput);
  const capacity = Number(form.maxMealCapacity);

  if (orgName.length < 2 || orgName.length > 150) {
    return {
      ok: false,
      error: "Organization name must be between 2 and 150 characters.",
    };
  }
  if (contactPerson.length < 2 || contactPerson.length > 120) {
    return {
      ok: false,
      error: "Contact person must be between 2 and 120 characters.",
    };
  }
  if (!PHONE_REGEX.test(contactPhone)) {
    return {
      ok: false,
      error: "Enter a valid contact phone number (7–25 digits/symbols).",
    };
  }
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    return { ok: false, error: "Enter a valid contact email address." };
  }
  if (addressLine.length < 3 || addressLine.length > 250) {
    return {
      ok: false,
      error: "Address line must be between 3 and 250 characters.",
    };
  }
  if (city.length < 2 || district.length < 2 || state.length < 2) {
    return {
      ok: false,
      error: "City, district, and state must each be at least 2 characters.",
    };
  }
  if (!INDIAN_PIN_REGEX.test(postalCode)) {
    return {
      ok: false,
      error: "Postal code must be a valid 6-digit Indian PIN code.",
    };
  }
  if (
    form.latitudeInput.trim() === "" ||
    form.longitudeInput.trim() === "" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return {
      ok: false,
      error:
        "Enter valid coordinates: latitude (-90 to 90) and longitude (-180 to 180).",
    };
  }
  if (form.acceptedFoodTypes.length === 0) {
    return {
      ok: false,
      error: "Select at least one accepted food type.",
    };
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100_000) {
    return {
      ok: false,
      error: "Max meal capacity must be a whole number between 1 and 100,000.",
    };
  }

  const openTrimmed = form.openTime.trim();
  const closeTrimmed = form.closeTime.trim();
  let operatingHours: { open: string; close: string } | null = null;
  if (openTrimmed || closeTrimmed) {
    if (
      !TIME_24H_REGEX.test(openTrimmed) ||
      !TIME_24H_REGEX.test(closeTrimmed)
    ) {
      return {
        ok: false,
        error: "Operating hours must use HH:mm 24-hour format (e.g., 09:00).",
      };
    }
    operatingHours = { open: openTrimmed, close: closeTrimmed };
  }

  return {
    ok: true,
    value: {
      organizationName: orgName,
      registrationNumber: form.registrationNumber.trim() || null,
      description: form.description.trim() || null,
      contactPerson,
      contactPhone,
      contactEmail: contactEmail || null,
      addressLine,
      city,
      district,
      state,
      postalCode,
      location: {
        type: "Point",
        coordinates: [lng, lat],
      },
      acceptedFoodTypes: Array.from(new Set(form.acceptedFoodTypes)),
      maxMealCapacity: capacity,
      operatingHours,
      operatingDays: Array.from(new Set(form.operatingDays)),
      isCurrentlyAccepting: form.isCurrentlyAccepting,
    },
  };
}

export interface NgoProfilePanelProps {
  readonly ngoApi: NgoApiClient;
  readonly profile: BackendPublicNgoProfile | null;
  readonly onProfileUpdated: (profile: BackendPublicNgoProfile) => void;
  readonly onVerificationStateChanged?: () => Promise<void>;
}

export function NgoProfilePanel({
  ngoApi,
  profile,
  onProfileUpdated,
  onVerificationStateChanged,
}: NgoProfilePanelProps) {
  const isRegistrationMode = profile === null;
  const [editing, setEditing] = useState(isRegistrationMode);
  const [form, setForm] = useState<NgoFormState>(() =>
    profile ? formStateFromProfile(profile) : emptyNgoFormState()
  );
  const [saving, setSaving] = useState(false);
  const [submittingVerification, setSubmittingVerification] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const openEditor = () => {
    setForm(profile ? formStateFromProfile(profile) : emptyNgoFormState());
    setFormError(null);
    setEditing(true);
  };

  const handleUseBrowserLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setFormError("Browser geolocation unavailable. Enter coordinates manually.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitudeInput: pos.coords.latitude.toFixed(6),
          longitudeInput: pos.coords.longitude.toFixed(6),
        }));
        setLocating(false);
        toast.success("Coordinates populated");
      },
      () => {
        setLocating(false);
        setFormError("Could not read browser location. Enter coordinates manually.");
      },
      { timeout: 10_000 }
    );
  };

  const handleSubmitProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const validated = validateNgoProfileForm(form);
    if (!validated.ok) {
      setFormError(validated.error);
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const saved = profile
        ? await ngoApi.updateMyProfile(validated.value)
        : await ngoApi.registerProfile(validated.value);

      const statusChanged =
        !profile ||
        profile.verificationStatus !== saved.verificationStatus;

      onProfileUpdated(saved);
      setEditing(false);
      toast.success(
        profile
          ? "NGO profile updated"
          : "NGO profile registered (pending admin verification)"
      );

      if (statusChanged && onVerificationStateChanged) {
        await onVerificationStateChanged();
      }
    } catch (error: unknown) {
      const msg = formatBackendApiError(error);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleResubmit = async () => {
    if (!profile || submittingVerification) return;
    setSubmittingVerification(true);
    try {
      const updated = await ngoApi.submitForVerification();
      onProfileUpdated(updated);
      toast.success("NGO profile submitted for admin verification");
      if (onVerificationStateChanged) {
        await onVerificationStateChanged();
      }
    } catch (error: unknown) {
      toast.error(formatBackendApiError(error));
    } finally {
      setSubmittingVerification(false);
    }
  };

  if (!editing && profile) {
    return (
      <Card>
        <CardHeader className="gap-3 border-b border-border pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Building2 className="h-4 w-4 text-forest" aria-hidden="true" />
                  <span>{profile.organizationName}</span>
                </CardTitle>
                <StatusBadge
                  kind="verification"
                  status={profile.verificationStatus}
                />
              </div>
              <CardDescription>
                {profile.addressLine}, {profile.city}, {profile.district},{" "}
                {profile.state} {profile.postalCode}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {profile.verificationStatus === "rejected" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={submittingVerification}
                  onClick={() => void handleResubmit()}
                >
                  {submittingVerification ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Resubmit for verification</span>
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openEditor}
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit NGO profile</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          {profile.verificationStatus === "pending" ? (
            <Alert>
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Awaiting administrator verification</AlertTitle>
              <AlertDescription>
                Your NGO profile is pending review. Accepting food rescue offers
                and dispatching volunteers unlock once an admin approves your
                organization.
              </AlertDescription>
            </Alert>
          ) : profile.verificationStatus === "rejected" ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Verification rejected</AlertTitle>
              <AlertDescription>
                Update your organization profile if needed and click
                &ldquo;Resubmit for verification&rdquo; so an administrator can
                re-review your NGO.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-sage-tint/35 px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-forest">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Verified NGO active</span>
              </span>
              {profile.verifiedAt ? (
                <span className="text-muted-foreground">
                  Verified on {new Date(profile.verifiedAt).toLocaleDateString()}
                </span>
              ) : null}
            </div>
          )}

          <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-muted-foreground">Contact person</div>
              <div className="mt-0.5 font-medium text-foreground">
                {profile.contactPerson}
              </div>
              <div className="text-muted-foreground">{profile.contactPhone}</div>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-muted-foreground">Meal capacity</div>
              <div className="mt-0.5 font-medium text-foreground tabular-nums">
                {profile.maxMealCapacity.toLocaleString()} meals / offer
              </div>
              <div className="text-muted-foreground">
                {profile.isCurrentlyAccepting
                  ? "Currently accepting offers"
                  : "Intake paused"}
              </div>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-muted-foreground">Accepted diets</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {profile.acceptedFoodTypes.map((ft) => (
                  <Badge key={ft} variant="secondary">
                    {NGO_FOOD_TYPE_LABELS[ft]}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="text-muted-foreground">Operating schedule</div>
              <div className="mt-0.5 font-medium text-foreground">
                {profile.operatingHours
                  ? `${profile.operatingHours.open}–${profile.operatingHours.close}`
                  : "Hours not specified"}
              </div>
              <div className="text-muted-foreground">
                {profile.operatingDays.length > 0
                  ? profile.operatingDays
                      .map((d) => OPERATING_DAY_LABELS[d])
                      .join(", ")
                  : "All days / flexible"}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-forest" aria-hidden="true" />
              <span>
                {profile
                  ? "Update NGO Organization Profile"
                  : "Register Your NGO Profile"}
              </span>
            </CardTitle>
            <CardDescription>
              {profile?.verificationStatus === "verified"
                ? "Note: modifying organization name, registration number, address, PIN, or coordinates resets verification to pending until re-approved by an admin."
                : "New and updated NGO profiles start in pending verification and must be approved by an administrator."}
            </CardDescription>
          </div>
          {profile ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => {
                setEditing(false);
                setFormError(null);
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Cancel</span>
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={(e) => void handleSubmitProfile(e)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="ngo-org-name">Organization name</Label>
              <Input
                id="ngo-org-name"
                value={form.organizationName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, organizationName: e.target.value }))
                }
                placeholder="e.g., Annapurna Seva Foundation"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-reg-no">
                Registration number (optional)
              </Label>
              <Input
                id="ngo-reg-no"
                value={form.registrationNumber}
                onChange={(e) =>
                  setForm((p) => ({ ...p, registrationNumber: e.target.value }))
                }
                placeholder="e.g., E/1234/VAD"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="ngo-desc">Description (optional)</Label>
              <Textarea
                id="ngo-desc"
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Community kitchen capacity, night shelter routes, or receiving instructions"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-contact-person">Contact person</Label>
              <Input
                id="ngo-contact-person"
                value={form.contactPerson}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactPerson: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-contact-phone">Contact phone</Label>
              <Input
                id="ngo-contact-phone"
                value={form.contactPhone}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactPhone: e.target.value }))
                }
                placeholder="+919825011420"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-contact-email">
                Contact email (optional)
              </Label>
              <Input
                id="ngo-contact-email"
                type="email"
                value={form.contactEmail}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactEmail: e.target.value }))
                }
                placeholder="ops@ngo.org"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="ngo-address">Street address</Label>
              <Input
                id="ngo-address"
                value={form.addressLine}
                onChange={(e) =>
                  setForm((p) => ({ ...p, addressLine: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-pin">Postal code (6-digit PIN)</Label>
              <Input
                id="ngo-pin"
                value={form.postalCode}
                onChange={(e) =>
                  setForm((p) => ({ ...p, postalCode: e.target.value }))
                }
                placeholder="390001"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-city">City</Label>
              <Input
                id="ngo-city"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-district">District</Label>
              <Input
                id="ngo-district"
                value={form.district}
                onChange={(e) =>
                  setForm((p) => ({ ...p, district: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-state">State</Label>
              <Input
                id="ngo-state"
                value={form.state}
                onChange={(e) =>
                  setForm((p) => ({ ...p, state: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-lat">Latitude (-90 to 90)</Label>
              <Input
                id="ngo-lat"
                type="number"
                step="any"
                min={-90}
                max={90}
                value={form.latitudeInput}
                onChange={(e) =>
                  setForm((p) => ({ ...p, latitudeInput: e.target.value }))
                }
                placeholder="22.3072"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-lng">Longitude (-180 to 180)</Label>
              <Input
                id="ngo-lng"
                type="number"
                step="any"
                min={-180}
                max={180}
                value={form.longitudeInput}
                onChange={(e) =>
                  setForm((p) => ({ ...p, longitudeInput: e.target.value }))
                }
                placeholder="73.1812"
                required
              />
            </div>

            <div className="flex items-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                disabled={locating || saving}
                onClick={handleUseBrowserLocation}
              >
                {locating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Use browser coordinates</span>
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-capacity">Max meal capacity</Label>
              <Input
                id="ngo-capacity"
                type="number"
                min={1}
                max={100000}
                value={form.maxMealCapacity}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maxMealCapacity: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-open">Opening time (HH:mm, optional)</Label>
              <Input
                id="ngo-open"
                value={form.openTime}
                onChange={(e) =>
                  setForm((p) => ({ ...p, openTime: e.target.value }))
                }
                placeholder="08:00"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ngo-close">Closing time (HH:mm, optional)</Label>
              <Input
                id="ngo-close"
                value={form.closeTime}
                onChange={(e) =>
                  setForm((p) => ({ ...p, closeTime: e.target.value }))
                }
                placeholder="22:00"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Accepted food types</Label>
            <div className="flex flex-wrap gap-3">
              {NGO_ACCEPTED_FOOD_TYPES.map((ft) => {
                const checked = form.acceptedFoodTypes.includes(ft);
                return (
                  <label
                    key={ft}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-muted/25 px-3 py-1.5 text-xs"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(isChecked) =>
                        setForm((p) => ({
                          ...p,
                          acceptedFoodTypes: isChecked
                            ? Array.from(new Set([...p.acceptedFoodTypes, ft]))
                            : p.acceptedFoodTypes.filter((x) => x !== ft),
                        }))
                      }
                    />
                    <span>{NGO_FOOD_TYPE_LABELS[ft]}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Operating days (optional)</Label>
            <div className="flex flex-wrap gap-2">
              {OPERATING_DAYS.map((day) => {
                const checked = form.operatingDays.includes(day);
                return (
                  <label
                    key={day}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-muted/25 px-2.5 py-1 text-xs"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(isChecked) =>
                        setForm((p) => ({
                          ...p,
                          operatingDays: isChecked
                            ? Array.from(new Set([...p.operatingDays, day]))
                            : p.operatingDays.filter((x) => x !== day),
                        }))
                      }
                    />
                    <span>{OPERATING_DAY_LABELS[day]}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={form.isCurrentlyAccepting}
              onCheckedChange={(checked) =>
                setForm((p) => ({ ...p, isCurrentlyAccepting: Boolean(checked) }))
              }
            />
            <span>NGO is currently accepting new food rescue offers</span>
          </label>

          {formError ? (
            <Alert variant="destructive">
              <AlertTitle>Cannot save NGO profile</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Saving NGO profile...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {profile ? "Save NGO Profile" : "Register NGO Profile"}
                  </span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
