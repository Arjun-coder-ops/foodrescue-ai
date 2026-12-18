import { useRef, useState, type ChangeEvent } from "react";
import {
  Camera,
  CheckCircle2,
  KeyRound,
  MapPin,
  ShieldCheck,
  Trash2,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import winterHandoffImg from "@/assets/winter-handoff.jpg";
import { StatusBadge } from "@/components/common";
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
import { Textarea } from "@/components/ui/textarea";
import { formatMeals } from "@/lib/formatters";
import type { Pickup } from "@/types";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface OtpVerificationConsoleProps {
  readonly pickup: Pickup;
  readonly onClaimPickup: (pickupId: string) => void;
  readonly onVerifyPickupOtp: (
    pickupId: string,
    code: string
  ) => { ok: boolean; message: string };
  readonly onVerifyDelivery: (
    pickupId: string,
    code: string,
    photoDataUrl: string | null,
    photoFileName: string | null,
    notes: string
  ) => { ok: boolean; message: string };
}

/**
 * Interactive 6-digit Donor Pickup OTP & NGO Delivery OTP + photo proof console.
 * Clearly labeled as a frontend UI prototype until backend validation exists.
 */
export function OtpVerificationConsole({
  pickup,
  onClaimPickup,
  onVerifyPickupOtp,
  onVerifyDelivery,
}: OtpVerificationConsoleProps) {
  const [pickupCode, setPickupCode] = useState("");
  const [pickupError, setPickupError] = useState<string | null>(null);

  const [deliveryCode, setDeliveryCode] = useState("");
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(
    pickup.deliveryProof?.photoDataUrl ?? null
  );
  const [photoFileName, setPhotoFileName] = useState<string | null>(
    pickup.deliveryProof?.photoFileName ?? null
  );
  const [deliveryNotes, setDeliveryNotes] = useState(
    pickup.deliveryProof?.notes ?? ""
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const expectedPickupOtp = pickup.deliveryProof?.pickupOtpCode ?? "482916";
  const expectedDeliveryOtp = pickup.deliveryProof?.deliveryOtpCode ?? "915402";
  const pickupDone = Boolean(pickup.deliveryProof?.pickupVerifiedAt);
  const deliveryDone = Boolean(pickup.deliveryProof?.deliveryVerifiedAt);

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setDeliveryError("Upload a JPG, PNG, or WebP delivery proof photo.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setDeliveryError("Delivery photo must be under 5 MB.");
      return;
    }
    setDeliveryError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
        setPhotoFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const handleConfirmPickup = () => {
    const res = onVerifyPickupOtp(pickup.id, pickupCode);
    if (!res.ok) {
      setPickupError(res.message);
      toast.error(res.message);
      return;
    }
    setPickupError(null);
    toast.success(res.message);
  };

  const handleConfirmDelivery = () => {
    const res = onVerifyDelivery(
      pickup.id,
      deliveryCode,
      photoDataUrl,
      photoFileName,
      deliveryNotes
    );
    if (!res.ok) {
      setDeliveryError(res.message);
      toast.error(res.message);
      return;
    }
    setDeliveryError(null);
    toast.success(res.message);
  };

  return (
    <Card>
      <CardHeader className="gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-lg">{pickup.listingTitle}</CardTitle>
            <CardDescription>
              {pickup.donorName} → {pickup.ngoName} ({formatMeals(pickup.estimatedMeals)})
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="pickup" status={pickup.status} />
            <Badge variant="secondary">UI prototype OTP — client demo</Badge>
          </div>
        </div>

        <div className="grid gap-3 rounded-lg bg-muted/40 p-3.5 text-xs sm:grid-cols-2">
          <div className="space-y-1">
            <div className="font-semibold text-foreground">Pickup location</div>
            <div className="flex items-start gap-1.5 text-muted-foreground">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
              <span>{pickup.donorAddress}</span>
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-foreground">NGO destination</div>
            <div className="flex items-start gap-1.5 text-muted-foreground">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" aria-hidden="true" />
              <span>{pickup.ngoAddress}</span>
            </div>
          </div>
          <div className="text-muted-foreground">
            Courier: <span className="font-medium text-foreground">{pickup.courierName}</span> ({pickup.vehicleLabel})
          </div>
          <div className="text-muted-foreground sm:text-right">
            Travel estimate: {pickup.distanceKm.toFixed(1)} km ({pickup.etaMinutes > 0 ? `${pickup.etaMinutes} min ETA` : "Arrived"})
          </div>
          {pickup.instructions ? (
            <div className="border-t border-border pt-2 text-muted-foreground sm:col-span-2">
              <span className="font-semibold text-foreground">Instructions: </span>
              {pickup.instructions}
            </div>
          ) : null}
        </div>

        {pickup.status === "driver_assigned" || pickup.status === "scheduled" ? (
          <div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onClaimPickup(pickup.id)}
            >
              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mark en route to donor</span>
            </Button>
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="grid gap-6 pt-6 lg:grid-cols-2">
        {/* Checkpoint 1: 6-digit Donor Pickup OTP */}
        <div className="space-y-4 rounded-xl border border-border bg-ivory/50 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-charcoal">
                <KeyRound className="h-4 w-4 text-forest" aria-hidden="true" />
                <span>Checkpoint #1: Donor Pickup OTP</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Prototype check only — demo donor OTP is{" "}
                <span className="font-mono font-semibold text-forest">
                  {expectedPickupOtp}
                </span>
              </p>
            </div>
            <Badge variant={pickupDone ? "success" : "outline"}>
              {pickupDone
                ? `Verified ${pickup.deliveryProof?.pickupVerifiedAt}`
                : "Pending"}
            </Badge>
          </div>

          {!pickupDone ? (
            <div className="space-y-3">
              <Label>Enter 6-digit donor code</Label>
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
                <p className="text-xs font-medium text-destructive" role="alert">
                  {pickupError}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={handleConfirmPickup}>
                  Confirm Pickup OTP
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setPickupCode(expectedPickupOtp);
                    setPickupError(null);
                  }}
                >
                  Auto-fill demo OTP
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-emerald/30 bg-emerald-tint/45 p-3 text-xs font-medium text-forest">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Pickup confirmed at {pickup.deliveryProof?.pickupVerifiedAt}. Food
                is in thermal transit to {pickup.ngoName}.
              </span>
            </div>
          )}
        </div>

        {/* Checkpoint 2: 6-digit NGO Delivery OTP + Photo Proof */}
        <div className="space-y-4 rounded-xl border border-border bg-ivory/50 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-charcoal">
                <ShieldCheck
                  className="h-4 w-4 text-emerald"
                  aria-hidden="true"
                />
                <span>Checkpoint #2: NGO Delivery OTP &amp; Proof</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Prototype check only — demo NGO OTP is{" "}
                <span className="font-mono font-semibold text-forest">
                  {expectedDeliveryOtp}
                </span>
              </p>
            </div>
            <Badge variant={deliveryDone ? "success" : "outline"}>
              {deliveryDone
                ? `Verified ${pickup.deliveryProof?.deliveryVerifiedAt}`
                : "Awaiting"}
            </Badge>
          </div>

          {!deliveryDone ? (
            <div className="space-y-3">
              <Label>Enter 6-digit NGO delivery code</Label>
              <div className="overflow-x-auto pb-1">
                <InputOTP
                  maxLength={6}
                  value={deliveryCode}
                  onChange={(val) => {
                    setDeliveryCode(val);
                    setDeliveryError(null);
                  }}
                  aria-label="6-digit NGO delivery OTP"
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

              <Input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label="Upload delivery proof photo"
                onChange={handlePhotoChange}
              />

              {photoDataUrl ? (
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-lg border border-border">
                    <img
                      src={photoDataUrl}
                      alt="NGO delivery photo proof preview"
                      className="aspect-[16/9] max-h-40 w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-muted-foreground">
                      {photoFileName ?? "handoff-proof.jpg"}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setPhotoDataUrl(null);
                        setPhotoFileName(null);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove photo</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Upload delivery photo</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setPhotoDataUrl(winterHandoffImg);
                      setPhotoFileName("demo-ngo-handoff.jpg");
                      setDeliveryError(null);
                    }}
                  >
                    Use sample handoff photo
                  </Button>
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor={`notes-${pickup.id}`}>Handoff note</Label>
                <Textarea
                  id={`notes-${pickup.id}`}
                  rows={2}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Optional thermal or receiving desk note..."
                />
              </div>

              {deliveryError ? (
                <p className="text-xs font-medium text-destructive" role="alert">
                  {deliveryError}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={!pickupDone}
                  onClick={handleConfirmDelivery}
                >
                  Complete Delivery &amp; Update Impact
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDeliveryCode(expectedDeliveryOtp);
                    setDeliveryError(null);
                  }}
                >
                  Auto-fill demo OTP
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-lg border border-emerald/30 bg-emerald-tint/45 p-3 text-xs font-medium text-forest">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Delivered &amp; verified at{" "}
                  {pickup.deliveryProof?.deliveryVerifiedAt}. Impact ledger
                  updated.
                </span>
              </div>
              {pickup.deliveryProof?.photoDataUrl ? (
                <div className="overflow-hidden rounded-lg border border-border">
                  <img
                    src={pickup.deliveryProof.photoDataUrl}
                    alt="Verified delivery handoff proof"
                    className="aspect-[16/9] max-h-40 w-full object-cover"
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
