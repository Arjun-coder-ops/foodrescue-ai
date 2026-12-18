import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Clock,
  KeyRound,
  ShieldCheck,
  Truck,
  UserCheck,
  UtensilsCrossed,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const AUDIT_ITEMS = [
  { label: "Assigned volunteer identity", icon: UserCheck },
  { label: "OTP verification", icon: KeyRound },
  { label: "Pickup timestamp", icon: Clock },
  { label: "Delivery timestamp", icon: Clock },
  { label: "Rescue audit trail", icon: ClipboardCheck },
];

export function VerificationSection() {
  return (
    <section className="border-t border-border bg-sage-tint/35">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl space-y-2.5">
          <h2 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
            Trusted food handover, verified twice
          </h2>
          <p className="text-base text-muted-foreground">
            Both handovers must be independently verified so donors, receiving
            kitchens, and coordinators share an accurate record of transfer.
          </p>
          <Badge variant="success">Chain-of-custody checkpoints</Badge>
        </div>

        {/* Visual Flow: Donor -> Volunteer -> NGO */}
        <div className="mt-10 rounded-xl border border-border bg-card p-6 [box-shadow:var(--shadow-s)] sm:p-8">
          <div className="grid items-center gap-4 md:grid-cols-5">
            <div className="flex items-center gap-3 rounded-lg border border-border bg-ivory/70 p-4 md:col-span-1">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sage-tint text-forest">
                <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="text-sm font-semibold text-charcoal">Donor</div>
                <div className="text-xs text-muted-foreground">
                  Issues pickup OTP
                </div>
              </div>
            </div>

            <div className="hidden items-center justify-center text-forest md:flex">
              <div className="flex items-center gap-1.5 text-xs font-medium">
                <span className="h-px w-8 bg-border" />
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-forest/25 bg-sage-tint/60 p-4 md:col-span-1">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-forest text-ivory">
                <Truck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="text-sm font-semibold text-charcoal">
                  Volunteer
                </div>
                <div className="text-xs text-muted-foreground">
                  Enters both codes
                </div>
              </div>
            </div>

            <div className="hidden items-center justify-center text-forest md:flex">
              <div className="flex items-center gap-1.5 text-xs font-medium">
                <span className="h-px w-8 bg-border" />
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-border bg-ivory/70 p-4 md:col-span-1">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sage-tint text-forest">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="text-sm font-semibold text-charcoal">NGO</div>
                <div className="text-xs text-muted-foreground">
                  Issues delivery OTP
                </div>
              </div>
            </div>
          </div>

          {/* Two Checkpoint Cards */}
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <Card className="bg-ivory/55 shadow-none">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-forest">
                    Donor checkpoint
                  </span>
                  <Badge variant="outline" className="font-mono">
                    OTP #1
                  </Badge>
                </div>
                <CardTitle className="text-base">
                  Collection confirmation at kitchen loading bay
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Donor verifies the assigned volunteer when food is collected,
                  recording the pickup timestamp and batch transfer.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-ivory/55 shadow-none">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald">
                    NGO checkpoint
                  </span>
                  <Badge variant="outline" className="font-mono">
                    OTP #2
                  </Badge>
                </div>
                <CardTitle className="text-base">
                  Delivery confirmation at community kitchen
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  NGO representative verifies delivery when food arrives,
                  closing the rescue and updating verified impact metrics.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Audit Trail Highlights */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center gap-2">
              {AUDIT_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Badge key={item.label} variant="secondary" className="gap-1.5 py-1">
                    <Icon className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Badge>
                );
              })}
            </div>

            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald" aria-hidden="true" />
              <span>
                OTP confirms handover custody alongside NGO vetting, safe-use
                deadlines, and food-handling logs.
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
