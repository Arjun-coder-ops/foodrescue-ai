import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sparkles,
  Thermometer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  RESCUE_STAGES,
  VADODARA_BATCH_DEMO,
  type RescueStageId,
} from "@/data";
import { useCountdown } from "@/hooks";
import { cn } from "@/lib/utils";
import { ShowcaseDispatchPanel } from "./ShowcaseDispatchPanel";
import { ShowcaseNgoTable } from "./ShowcaseNgoTable";

export function ProductShowcaseSection() {
  const [stageId, setStageId] = useState<RescueStageId>("escalation");
  const [donorOtpInput, setDonorOtpInput] = useState("4829");
  const [ngoOtpInput, setNgoOtpInput] = useState("9154");
  const [manualDonorVerified, setManualDonorVerified] = useState(false);
  const [manualNgoVerified, setManualNgoVerified] = useState(false);

  const stageIndex = RESCUE_STAGES.findIndex((s) => s.id === stageId);
  const activeStage = RESCUE_STAGES[stageIndex] ?? RESCUE_STAGES[0];
  const countdown = useCountdown(activeStage.countdownOffsetSeconds, true);

  const isDonorVerified = activeStage.donorOtp.verified || manualDonorVerified;
  const isNgoVerified = activeStage.ngoOtp.verified || manualNgoVerified;

  const handleStageChange = (value: string) => {
    setStageId(value as RescueStageId);
    setManualDonorVerified(false);
    setManualNgoVerified(false);
  };

  const handleAdvanceStage = () => {
    const nextIndex = (stageIndex + 1) % RESCUE_STAGES.length;
    handleStageChange(RESCUE_STAGES[nextIndex].id);
  };

  return (
    <section
      id="showcase"
      aria-labelledby="showcase-heading"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24"
    >
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl space-y-1.5">
          <h2
            id="showcase-heading"
            className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl"
          >
            Watch a live rescue unfold in real time
          </h2>
          <p className="text-base text-muted-foreground">
            Explore how an evening catering surplus in Vadodara moves from AI
            NGO ranking and automatic escalation to dual-OTP delivery.
          </p>
        </div>

        <Badge variant="secondary" className="w-fit shrink-0">
          Illustrative demo simulation
        </Badge>
      </div>

      <Card className="overflow-hidden [box-shadow:var(--shadow-m)]">
        {/* Console Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-muted/45 px-5 py-4 sm:px-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full bg-emerald"
                aria-hidden="true"
              />
              <h3 className="text-sm font-semibold text-charcoal sm:text-base">
                {VADODARA_BATCH_DEMO.donorName}
              </h3>
              <Badge variant="outline">{VADODARA_BATCH_DEMO.donorLocation}</Badge>
              <Badge variant="secondary">{VADODARA_BATCH_DEMO.batchCode}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="font-medium text-charcoal">
                {VADODARA_BATCH_DEMO.portions} portions (
                {VADODARA_BATCH_DEMO.weightKg} kg)
              </span>
              <span>{VADODARA_BATCH_DEMO.foodSummary}</span>
              <span className="inline-flex items-center gap-1 font-mono text-forest">
                <Thermometer className="h-3.5 w-3.5" aria-hidden="true" />
                {VADODARA_BATCH_DEMO.holdingSpec}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-2 [box-shadow:var(--shadow-s)]">
            <Clock
              className="h-4 w-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div>
              <div className="text-[11px] font-medium text-muted-foreground">
                Safe-use countdown
              </div>
              <div
                aria-live="off"
                className="font-mono text-sm font-semibold text-charcoal tabular-nums"
              >
                {countdown.hours}h {countdown.minutes}m {countdown.seconds}s
                remaining
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Stage Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-ivory/60 px-5 py-3 sm:px-6">
          <Tabs
            value={stageId}
            onValueChange={handleStageChange}
            className="w-full overflow-x-auto sm:w-auto"
          >
            <TabsList aria-label="Rescue lifecycle simulation stages">
              {RESCUE_STAGES.map((stage) => (
                <TabsTrigger key={stage.id} value={stage.id}>
                  {stage.stepLabel}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAdvanceStage}
          >
            {stageIndex === RESCUE_STAGES.length - 1 ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Replay rescue</span>
              </>
            ) : (
              <>
                <span>Simulate next stage</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </Button>
        </div>

        {/* Console Body */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeStage.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.19, 1, 0.22, 1] }}
            className="grid gap-6 p-5 sm:p-6 lg:grid-cols-12"
          >
            <div className="space-y-5 lg:col-span-7">
              <div
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-4 text-xs leading-relaxed",
                  activeStage.escalationBanner.variant === "warning" &&
                    "border-warning/30 bg-warning-foreground/80",
                  activeStage.escalationBanner.variant === "success" &&
                    "border-emerald/30 bg-emerald-tint/50",
                  activeStage.escalationBanner.variant === "info" &&
                    "border-border bg-sage-tint/50"
                )}
              >
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-forest">
                  {activeStage.escalationBanner.variant === "warning" ? (
                    <ArrowLeftRight
                      className="h-4 w-4 text-warning"
                      aria-hidden="true"
                    />
                  ) : activeStage.escalationBanner.variant === "success" ? (
                    <CheckCircle2
                      className="h-4 w-4 text-emerald"
                      aria-hidden="true"
                    />
                  ) : (
                    <Sparkles className="h-4 w-4 text-forest" aria-hidden="true" />
                  )}
                </span>
                <div className="space-y-1">
                  <div className="font-semibold text-charcoal">
                    {activeStage.escalationBanner.title}
                  </div>
                  <p className="text-muted-foreground">
                    {activeStage.escalationBanner.detail}
                  </p>
                </div>
              </div>

              <ShowcaseNgoTable stageId={activeStage.id} />
            </div>

            <ShowcaseDispatchPanel
              stage={activeStage}
              donorOtpInput={donorOtpInput}
              ngoOtpInput={ngoOtpInput}
              isDonorVerified={isDonorVerified}
              isNgoVerified={isNgoVerified}
              onDonorOtpChange={setDonorOtpInput}
              onNgoOtpChange={setNgoOtpInput}
              onVerifyDonor={() => {
                setDonorOtpInput(activeStage.donorOtp.code);
                setManualDonorVerified(true);
              }}
              onVerifyNgo={() => {
                setNgoOtpInput(activeStage.ngoOtp.code);
                setManualNgoVerified(true);
              }}
            />
          </motion.div>
        </AnimatePresence>
      </Card>
    </section>
  );
}
