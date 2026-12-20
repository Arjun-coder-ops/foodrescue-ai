import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ImageOff,
  ImagePlus,
  KeyRound,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Utensils,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { SafeWindowCountdown, StatusBadge } from "@/components/common";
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
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useVolunteerApi } from "@/hooks/useVolunteerApi";
import {
  validateListingImageFile,
  type ImageUploadStage,
} from "@/services/donor-api";
import {
  formatVolunteerApiError,
  type VolunteerApiClient,
} from "@/services/volunteer-api";
import {
  BACKEND_FOOD_CATEGORY_LABELS,
  BACKEND_FOOD_TYPE_LABELS,
  BACKEND_QUANTITY_UNIT_LABELS,
} from "@/types/donor";
import {
  BACKEND_RESCUE_STATUS_LABELS,
  type BackendPublicFoodRescue,
  type ParticipantRescueDetailsResponse,
  type RescueProofUrlsResponse,
} from "@/types/volunteer";

export type ProofSlotKind = "pickup" | "delivery";

interface ProofSlotUploadState {
  stage: ImageUploadStage | null;
  progress: number;
  error: string | null;
}

const INITIAL_UPLOAD_STATE: ProofSlotUploadState = {
  stage: null,
  progress: 0,
  error: null,
};

export function canVerifyPickupOtpForRescue(
  rescue: BackendPublicFoodRescue
): boolean {
  return rescue.status === "assigned" && rescue.pickupOtpStatus.verifiedAt === null;
}

export function canAttachProofsForRescue(
  rescue: BackendPublicFoodRescue
): boolean {
  return rescue.status === "assigned" || rescue.status === "in_transit";
}

export const validateRescueProofFile = validateListingImageFile;

export interface VolunteerRescueConsoleProps {
  readonly details: ParticipantRescueDetailsResponse;
  readonly proofUrls?: RescueProofUrlsResponse | null;
  readonly proofsLoading?: boolean;
  readonly proofsError?: string | null;
  readonly volunteerApi?: VolunteerApiClient;
  readonly onRescueUpdated?: (rescue: BackendPublicFoodRescue) => void;
  readonly onProofUrlsUpdated?: (urls: RescueProofUrlsResponse) => void;
  readonly onRefreshDetails?: () => void;
  readonly onRefreshProofUrls?: () => void;
}

/**
 * Backend-connected Volunteer Rescue Operations Console.
 * Enforces volunteer-only pickup OTP verification, read-only delivery status,
 * S3 presigned pickup/delivery proof uploads, and strict lifecycle bounds.
 */
export function VolunteerRescueConsole({
  details,
  proofUrls: proofUrlsProp = null,
  proofsLoading = false,
  proofsError = null,
  volunteerApi: volunteerApiProp,
  onRescueUpdated,
  onProofUrlsUpdated,
  onRefreshDetails,
  onRefreshProofUrls,
}: VolunteerRescueConsoleProps) {
  const defaultVolunteerApi = useVolunteerApi();
  const volunteerApi = volunteerApiProp ?? defaultVolunteerApi;

  const [rescueOverride, setRescueOverride] =
    useState<BackendPublicFoodRescue | null>(null);
  const [proofUrlsOverride, setProofUrlsOverride] =
    useState<RescueProofUrlsResponse | null>(null);

  const rescue =
    rescueOverride && rescueOverride.id === details.rescue.id
      ? rescueOverride
      : details.rescue;
  const proofUrls =
    proofUrlsOverride && proofUrlsOverride.rescueId === details.rescue.id
      ? proofUrlsOverride
      : proofUrlsProp;
  const { listing, ngo } = details;

  const [pickupCode, setPickupCode] = useState("");
  const [pickupError, setPickupError] = useState<string | null>(null);
  const [verifyingPickup, setVerifyingPickup] = useState(false);

  const [uploadStateByKind, setUploadStateByKind] = useState<
    Record<ProofSlotKind, ProofSlotUploadState>
  >({
    pickup: INITIAL_UPLOAD_STATE,
    delivery: INITIAL_UPLOAD_STATE,
  });
  const [brokenProofs, setBrokenProofs] = useState<
    Record<ProofSlotKind, boolean>
  >({
    pickup: false,
    delivery: false,
  });
  const [refreshingProofs, setRefreshingProofs] = useState(false);
  const [localProofsError, setLocalProofsError] = useState<string | null>(null);

  const pickupFileInputRef = useRef<HTMLInputElement | null>(null);
  const deliveryFileInputRef = useRef<HTMLInputElement | null>(null);

  const pickupEditable = canVerifyPickupOtpForRescue(rescue);
  const proofsAllowed = canAttachProofsForRescue(rescue);
  const pickupDone = rescue.pickupOtpStatus.verifiedAt !== null;
  const deliveryDone = rescue.deliveryOtpStatus.verifiedAt !== null;

  const handleVerifyPickup = async () => {
    if (!pickupEditable || verifyingPickup) return;
    const cleaned = pickupCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setPickupError("Enter the 6-digit numeric Pickup OTP from the donor.");
      return;
    }

    setPickupError(null);
    setVerifyingPickup(true);
    try {
      const res = await volunteerApi.verifyPickupOtp({
        rescueId: rescue.id,
        otp: cleaned,
      });
      setRescueOverride(res.rescue);
      onRescueUpdated?.(res.rescue);
      setPickupCode("");
      toast.success("Pickup verified — rescue is now in transit to NGO.");
    } catch (error: unknown) {
      const message = formatVolunteerApiError(error);
      setPickupError(message);
      toast.error(message);
    } finally {
      setVerifyingPickup(false);
    }
  };

  const handleRefreshProofLinks = async () => {
    if (onRefreshProofUrls) {
      setBrokenProofs({ pickup: false, delivery: false });
      onRefreshProofUrls();
      return;
    }

    setRefreshingProofs(true);
    setLocalProofsError(null);
    setBrokenProofs({ pickup: false, delivery: false });
    try {
      const nextUrls = await volunteerApi.getProofUrls(rescue.id);
      setProofUrlsOverride(nextUrls);
      onProofUrlsUpdated?.(nextUrls);
    } catch (error: unknown) {
      const msg = formatVolunteerApiError(error);
      setLocalProofsError(msg);
      toast.error(msg);
    } finally {
      setRefreshingProofs(false);
    }
  };

  const handleProofFileChange = async (
    kind: ProofSlotKind,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!proofsAllowed) {
      setUploadStateByKind((prev) => ({
        ...prev,
        [kind]: {
          stage: "error",
          progress: 0,
          error: `Proof uploads are locked when rescue status is '${rescue.status}'.`,
        },
      }));
      return;
    }

    const validationError = validateRescueProofFile(file);
    if (validationError) {
      setUploadStateByKind((prev) => ({
        ...prev,
        [kind]: { stage: "error", progress: 0, error: validationError },
      }));
      return;
    }

    setUploadStateByKind((prev) => ({
      ...prev,
      [kind]: { stage: "requesting_url", progress: 20, error: null },
    }));

    try {
      const uploadFn =
        kind === "pickup"
          ? volunteerApi.uploadAndAttachPickupProof
          : volunteerApi.uploadAndAttachDeliveryProof;

      const updated = await uploadFn({
        rescueId: rescue.id,
        file,
        onStageChange: (stage, progress) => {
          setUploadStateByKind((prev) => ({
            ...prev,
            [kind]: {
              stage,
              progress,
              error: null,
            },
          }));
        },
      });

      setRescueOverride(updated.rescue);
      onRescueUpdated?.(updated.rescue);

      const refreshedUrls = await volunteerApi.getProofUrls(rescue.id);
      setProofUrlsOverride(refreshedUrls);
      onProofUrlsUpdated?.(refreshedUrls);
      setBrokenProofs((prev) => ({ ...prev, [kind]: false }));
      setUploadStateByKind((prev) => ({
        ...prev,
        [kind]: { stage: "uploaded", progress: 100, error: null },
      }));
      toast.success(
        kind === "pickup"
          ? "Pickup proof uploaded and attached"
          : "Delivery proof uploaded and attached"
      );
    } catch (error: unknown) {
      const msg = formatVolunteerApiError(error);
      setUploadStateByKind((prev) => ({
        ...prev,
        [kind]: { stage: "error", progress: 0, error: msg },
      }));
      toast.error(msg);
    }
  };

  const proofSlotConfigs = [
    {
      kind: "pickup" as const,
      title: "Pickup Proof Photograph",
      description: "Optional photo confirming sealed collection from donor.",
      metadata: rescue.pickupProof,
      download: proofUrls?.pickupProof ?? null,
      inputRef: pickupFileInputRef,
      inputLabel: "Upload pickup proof photograph",
    },
    {
      kind: "delivery" as const,
      title: "Delivery Proof Photograph",
      description: "Optional handoff photo at receiving NGO destination.",
      metadata: rescue.deliveryProof,
      download: proofUrls?.deliveryProof ?? null,
      inputRef: deliveryFileInputRef,
      inputLabel: "Upload delivery proof photograph",
    },
  ];

  const effectiveProofsError = localProofsError ?? proofsError;

  return (
    <Card>
      <CardHeader className="gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-lg">
              {listing?.foodName ?? "Assigned Food Rescue"}
            </CardTitle>
            <CardDescription>
              {ngo
                ? `Delivering to ${ngo.organizationName} (${ngo.city})`
                : BACKEND_RESCUE_STATUS_LABELS[rescue.status]}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="pickup" status={rescue.status} />
            {listing ? (
              <SafeWindowCountdown
                expiresAt={listing.safeUntil}
                status={listing.status}
              />
            ) : null}
            {onRefreshDetails ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRefreshDetails}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Refresh</span>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 rounded-lg bg-muted/40 p-3.5 text-xs sm:grid-cols-2">
          <div className="space-y-1">
            <div className="font-semibold text-foreground">
              Donor pickup location
            </div>
            <div className="flex items-start gap-1.5 text-muted-foreground">
              <MapPin
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest"
                aria-hidden="true"
              />
              <span>
                {listing
                  ? `${listing.pickupAddress} (${listing.location.coordinates[1].toFixed(4)}, ${listing.location.coordinates[0].toFixed(4)})`
                  : "Pickup address unavailable"}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-semibold text-foreground">
              Receiving NGO destination
            </div>
            <div className="flex items-start gap-1.5 text-muted-foreground">
              <Building2
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald"
                aria-hidden="true"
              />
              <span>
                {ngo
                  ? `${ngo.organizationName}, ${ngo.addressLine}, ${ngo.city}, ${ngo.district}, ${ngo.state} ${ngo.postalCode}`
                  : "Receiving NGO destination"}
              </span>
            </div>
          </div>

          {listing ? (
            <>
              <div className="flex flex-wrap items-center gap-2 text-foreground">
                <Utensils
                  className="h-3.5 w-3.5 text-forest"
                  aria-hidden="true"
                />
                <span className="font-semibold tabular-nums">
                  {listing.quantity}{" "}
                  {BACKEND_QUANTITY_UNIT_LABELS[listing.quantityUnit]}
                </span>
                <Badge variant="secondary">
                  {BACKEND_FOOD_CATEGORY_LABELS[listing.category]}
                </Badge>
                <Badge variant="outline">
                  {BACKEND_FOOD_TYPE_LABELS[listing.foodType]}
                </Badge>
              </div>
              <div className="flex items-center gap-1.5 text-muted-foreground sm:justify-end">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Prepared {new Date(listing.preparedAt).toLocaleString()} ·
                  Safe until {new Date(listing.safeUntil).toLocaleString()}
                </span>
              </div>
              {listing.description ? (
                <div className="border-t border-border pt-2 text-muted-foreground sm:col-span-2">
                  <span className="font-semibold text-foreground">Notes: </span>
                  {listing.description}
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        {rescue.status === "cancelled" ? (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Rescue cancelled</AlertTitle>
            <AlertDescription>
              {rescue.cancellationReason
                ? `Reason: ${rescue.cancellationReason}`
                : "This rescue has been cancelled."}
              {rescue.cancelledAt
                ? ` (${new Date(rescue.cancelledAt).toLocaleString()})`
                : ""}
            </AlertDescription>
          </Alert>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Checkpoint #1: Donor Pickup OTP (Volunteer submits) */}
          <div className="space-y-4 rounded-xl border border-border bg-ivory/50 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-charcoal">
                  <KeyRound
                    className="h-4 w-4 text-forest"
                    aria-hidden="true"
                  />
                  <span>Checkpoint #1: Donor Pickup OTP</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Obtain the 6-digit pickup code directly from the donor at
                  collection ({rescue.pickupOtpStatus.attempts}/
                  {rescue.pickupOtpStatus.maxAttempts} attempts used).
                </p>
              </div>
              <Badge variant={pickupDone ? "success" : "outline"}>
                {pickupDone
                  ? `Verified ${new Date(rescue.pickupOtpStatus.verifiedAt!).toLocaleTimeString()}`
                  : rescue.status === "cancelled"
                    ? "Cancelled"
                    : "Pending"}
              </Badge>
            </div>

            {pickupEditable ? (
              <div className="space-y-3">
                <Label>Enter 6-digit donor Pickup OTP</Label>
                <div className="overflow-x-auto pb-1">
                  <InputOTP
                    maxLength={6}
                    value={pickupCode}
                    onChange={(val) => {
                      setPickupCode(val);
                      setPickupError(null);
                    }}
                    aria-label="6-digit donor pickup OTP"
                  >
                    <InputOTPGroup>
                      <InputOTPSlot index={0} className="font-mono" />
                      <InputOTPSlot index={1} className="font-mono" />
                      <InputOTPSlot index={2} className="font-mono" />
                      <InputOTPSlot index={3} className="font-mono" />
                      <InputOTPSlot index={4} className="font-mono" />
                      <InputOTPSlot index={5} className="font-mono" />
                    </InputOTPGroup>
                  </InputOTP>
                </div>

                {pickupError ? (
                  <p
                    className="text-xs font-medium text-destructive"
                    role="alert"
                  >
                    {pickupError}
                  </p>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  disabled={verifyingPickup || pickupCode.trim().length !== 6}
                  onClick={() => void handleVerifyPickup()}
                >
                  {verifyingPickup ? (
                    <>
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Verifying pickup...</span>
                    </>
                  ) : (
                    <span>Verify Pickup OTP</span>
                  )}
                </Button>
              </div>
            ) : pickupDone ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald/30 bg-emerald-tint/45 p-3 text-xs font-medium text-forest">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Pickup confirmed at{" "}
                  {new Date(
                    rescue.pickupOtpStatus.verifiedAt!
                  ).toLocaleString()}
                  . Transit to receiving NGO is active.
                </span>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Pickup verification is unavailable because this rescue is{" "}
                {rescue.status}.
              </p>
            )}
          </div>

          {/* Checkpoint #2: NGO Delivery Verification (Read-only for Volunteer) */}
          <div className="space-y-4 rounded-xl border border-border bg-ivory/50 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-charcoal">
                  <ShieldCheck
                    className="h-4 w-4 text-emerald"
                    aria-hidden="true"
                  />
                  <span>Checkpoint #2: NGO Delivery Confirmation</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Delivery OTP verification is performed exclusively by the
                  receiving NGO upon arrival.
                </p>
              </div>
              <Badge variant={deliveryDone ? "success" : "outline"}>
                {deliveryDone
                  ? "Delivered"
                  : rescue.status === "in_transit"
                    ? "In transit"
                    : rescue.status === "cancelled"
                      ? "Cancelled"
                      : "Awaiting pickup"}
              </Badge>
            </div>

            {deliveryDone ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald/30 bg-emerald-tint/45 p-3 text-xs font-medium text-forest">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Delivery verified by receiving NGO at{" "}
                  {new Date(
                    rescue.deliveryOtpStatus.verifiedAt!
                  ).toLocaleString()}
                  .
                </span>
              </div>
            ) : rescue.status === "in_transit" ? (
              <Alert>
                <AlertTitle>Ready for NGO delivery handoff</AlertTitle>
                <AlertDescription>
                  Deliver the batch to{" "}
                  {ngo?.organizationName ?? "the receiving NGO"}. The NGO team
                  confirms completion on the platform using its Delivery OTP.
                </AlertDescription>
              </Alert>
            ) : rescue.status === "cancelled" ? (
              <p className="text-xs text-muted-foreground">
                Delivery confirmation will not occur for a cancelled rescue.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Verify Checkpoint #1 (Donor Pickup OTP) first before handing off
                at the NGO destination.
              </p>
            )}
          </div>
        </div>

        {/* S3 Pickup & Delivery Proof Photographs */}
        <div className="space-y-4 rounded-xl border border-border p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Pickup &amp; Delivery Proof Photographs
              </h3>
              <p className="text-xs text-muted-foreground">
                Direct S3 upload (JPEG, PNG, or WebP, max 5 MB).{" "}
                {proofsAllowed
                  ? "Allowed while assigned or in transit."
                  : `Uploads locked (${rescue.status}).`}
              </p>
            </div>
            {(rescue.pickupProof || rescue.deliveryProof) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={refreshingProofs || proofsLoading}
                onClick={() => void handleRefreshProofLinks()}
              >
                <RefreshCw
                  className={
                    refreshingProofs || proofsLoading
                      ? "h-3.5 w-3.5 animate-spin"
                      : "h-3.5 w-3.5"
                  }
                  aria-hidden="true"
                />
                <span>Refresh proof links</span>
              </Button>
            )}
          </div>

          {effectiveProofsError ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Proof preview error</AlertTitle>
              <AlertDescription>{effectiveProofsError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            {proofSlotConfigs.map((slot) => {
              const slotState = uploadStateByKind[slot.kind];
              const isUploading =
                slotState.stage === "requesting_url" ||
                slotState.stage === "uploading";
              const isBroken = brokenProofs[slot.kind];

              return (
                <div
                  key={slot.kind}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-muted/25 p-4 text-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {slot.title}
                      </span>
                      {slot.metadata ? (
                        <Badge variant="success">Attached</Badge>
                      ) : (
                        <Badge variant="outline">Not uploaded</Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground">{slot.description}</p>

                    {slot.download ? (
                      isBroken ? (
                        <div className="flex aspect-[16/9] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border bg-background p-4 text-center text-muted-foreground">
                          <ImageOff className="h-5 w-5" aria-hidden="true" />
                          <span>Proof image link expired or unavailable</span>
                        </div>
                      ) : (
                        <div className="overflow-hidden rounded-md border border-border bg-background">
                          <img
                            src={slot.download.url}
                            alt={slot.title}
                            className="aspect-[16/9] w-full object-cover"
                            onError={() =>
                              setBrokenProofs((prev) => ({
                                ...prev,
                                [slot.kind]: true,
                              }))
                            }
                          />
                        </div>
                      )
                    ) : slot.metadata ? (
                      <p className="rounded-md border border-dashed border-border bg-background p-3 text-muted-foreground">
                        Proof recorded at{" "}
                        {new Date(slot.metadata.uploadedAt).toLocaleString()}.
                        Click &ldquo;Refresh proof links&rdquo; to load preview.
                      </p>
                    ) : null}

                    {isUploading ? (
                      <div className="space-y-1">
                        <span className="text-muted-foreground">
                          {slotState.stage === "requesting_url"
                            ? "Requesting S3 upload URL..."
                            : "Uploading photograph to S3..."}
                        </span>
                        <Progress
                          value={slotState.progress}
                          aria-label={`${slot.title} upload progress`}
                        />
                      </div>
                    ) : null}

                    {slotState.error ? (
                      <p
                        className="font-medium text-destructive"
                        role="alert"
                      >
                        {slotState.error}
                      </p>
                    ) : null}
                  </div>

                  {proofsAllowed ? (
                    <div>
                      <Input
                        ref={slot.inputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isUploading}
                        className="sr-only"
                        aria-label={slot.inputLabel}
                        onChange={(e) =>
                          void handleProofFileChange(slot.kind, e)
                        }
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isUploading}
                        onClick={() => slot.inputRef.current?.click()}
                      >
                        {isUploading ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <ImagePlus
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {slot.metadata
                            ? `Replace ${slot.kind} proof`
                            : `Upload ${slot.kind} proof`}
                        </span>
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Audit History */}
        {rescue.auditTrail.length > 0 ? (
          <div className="space-y-2 border-t border-border pt-4 text-xs">
            <h3 className="font-semibold text-foreground">
              Rescue audit history
            </h3>
            <div className="space-y-1.5">
              {rescue.auditTrail.map((ev, idx) => (
                <div
                  key={`${ev.eventType}-${idx}`}
                  className="flex items-center justify-between gap-2 text-muted-foreground"
                >
                  <span className="capitalize">
                    {ev.eventType.replace(/_/g, " ")}
                  </span>
                  <span className="tabular-nums">
                    {new Date(ev.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
