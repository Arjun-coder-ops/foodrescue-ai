import { KeyRound, ShieldCheck, Truck } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Progress } from "@/components/ui/progress";
import type { RescueStageConfig } from "@/data";

export interface ShowcaseDispatchPanelProps {
  readonly stage: RescueStageConfig;
  readonly donorOtpInput: string;
  readonly ngoOtpInput: string;
  readonly isDonorVerified: boolean;
  readonly isNgoVerified: boolean;
  readonly onDonorOtpChange: (value: string) => void;
  readonly onNgoOtpChange: (value: string) => void;
  readonly onVerifyDonor: () => void;
  readonly onVerifyNgo: () => void;
}

export function ShowcaseDispatchPanel({
  stage,
  donorOtpInput,
  ngoOtpInput,
  isDonorVerified,
  isNgoVerified,
  onDonorOtpChange,
  onNgoOtpChange,
  onVerifyDonor,
  onVerifyNgo,
}: ShowcaseDispatchPanelProps) {
  return (
    <div className="space-y-4 lg:col-span-5">
      <div className="space-y-3 rounded-lg border border-border bg-ivory/65 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal">
            <Truck className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
            Volunteer dispatch
          </span>
          <Badge variant={stage.volunteer.statusTone}>
            {stage.volunteer.statusLabel}
          </Badge>
        </div>

        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9 border border-border">
            <AvatarFallback className="bg-forest text-xs font-semibold text-ivory">
              {stage.volunteer.initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-charcoal">
              {stage.volunteer.name}
            </div>
            <div className="text-xs text-muted-foreground">
              {stage.volunteer.vehicle}
            </div>
            <div className="text-[11px] font-medium text-forest">
              {stage.volunteer.etaText}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Route completion</span>
            <span className="font-mono tabular-nums">
              {stage.volunteer.progressPercent}%
            </span>
          </div>
          <Progress
            value={stage.volunteer.progressPercent}
            aria-label="Volunteer route completion"
          />
        </div>
      </div>

      <div className="space-y-3">
        <OtpCheckpointCard
          title="Checkpoint #1: Donor pickup OTP"
          subtitle={
            isDonorVerified
              ? "Confirmed at Alkapuri kitchen loading bay"
              : stage.donorOtp.statusLabel
          }
          badgeLabel={isDonorVerified ? "Verified" : "Pending"}
          verified={isDonorVerified}
          value={donorOtpInput}
          onChange={onDonorOtpChange}
          ariaLabel="Demo donor pickup OTP"
          buttonLabel={isDonorVerified ? "Pickup confirmed" : "Verify pickup"}
          onVerify={onVerifyDonor}
          icon={KeyRound}
        />

        <OtpCheckpointCard
          title="Checkpoint #2: NGO delivery OTP"
          subtitle={
            isNgoVerified
              ? "Confirmed at Fatehgunj community kitchen"
              : stage.ngoOtp.statusLabel
          }
          badgeLabel={isNgoVerified ? "Verified" : "Awaiting"}
          verified={isNgoVerified}
          value={ngoOtpInput}
          onChange={onNgoOtpChange}
          ariaLabel="Demo NGO delivery OTP"
          buttonLabel={isNgoVerified ? "Delivery verified" : "Verify delivery"}
          onVerify={onVerifyNgo}
          icon={ShieldCheck}
        />
      </div>
    </div>
  );
}

interface OtpCheckpointCardProps {
  readonly title: string;
  readonly subtitle: string;
  readonly badgeLabel: string;
  readonly verified: boolean;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly ariaLabel: string;
  readonly buttonLabel: string;
  readonly onVerify: () => void;
  readonly icon: typeof KeyRound;
}

function OtpCheckpointCard({
  title,
  subtitle,
  badgeLabel,
  verified,
  value,
  onChange,
  ariaLabel,
  buttonLabel,
  onVerify,
  icon: Icon,
}: OtpCheckpointCardProps) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-charcoal">{title}</div>
          <div className="text-[11px] text-muted-foreground">{subtitle}</div>
        </div>
        <Badge variant={verified ? "success" : "outline"}>{badgeLabel}</Badge>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <InputOTP
          maxLength={4}
          value={value}
          onChange={onChange}
          aria-label={ariaLabel}
        >
          <InputOTPGroup>
            <InputOTPSlot index={0} className="h-9 w-9 font-mono text-sm" />
            <InputOTPSlot index={1} className="h-9 w-9 font-mono text-sm" />
            <InputOTPSlot index={2} className="h-9 w-9 font-mono text-sm" />
            <InputOTPSlot index={3} className="h-9 w-9 font-mono text-sm" />
          </InputOTPGroup>
        </InputOTP>

        <Button
          type="button"
          size="sm"
          variant={verified ? "secondary" : "outline"}
          disabled={verified}
          onClick={onVerify}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </Button>
      </div>
    </div>
  );
}
