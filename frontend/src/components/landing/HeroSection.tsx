import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  Clock3,
  MapPin,
  ShieldCheck,
  Sparkles,
  Truck,
  Utensils,
} from "lucide-react";
import heroKitchenImg from "@/assets/hero-food-rescue.jpg";
import { LinkButton } from "@/components/common";

const ease = [0.22, 1, 0.36, 1] as const;

export function HeroSection() {
  return (
    <section className="relative isolate overflow-hidden bg-ivory">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -right-40 -top-48 h-[34rem] w-[34rem] rounded-full bg-sage-tint/70 blur-3xl" />
        <div className="absolute -bottom-64 -left-40 h-[30rem] w-[30rem] rounded-full bg-emerald-tint/60 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-forest/15 to-transparent" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 lg:px-8 lg:pb-28 lg:pt-20">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease }}
          className="relative z-10"
        >
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-forest/15 bg-white/75 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-forest shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald opacity-35 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald" />
            </span>
            Intelligent food rescue, coordinated
          </div>

          <h1 className="max-w-2xl font-display text-[2.8rem] font-medium leading-[0.99] tracking-[-0.045em] text-charcoal sm:text-6xl lg:text-[4.45rem]">
            Surplus food has a deadline.
            <span className="mt-2 block italic text-forest">
              Rescue has a system.
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
            FoodRescue AI turns surplus meals into time-critical rescues —
            structuring food details, matching nearby verified NGOs, and
            escalating offers when the clock keeps moving.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <LinkButton to="/donor/new" size="lg" className="group">
              Start a food rescue
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </LinkButton>
            <LinkButton to="/volunteer" variant="outline" size="lg">
              Join as a volunteer
            </LinkButton>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border/80 pt-5 text-xs font-medium text-muted-foreground sm:text-sm">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-forest" aria-hidden="true" />
              Verified handovers
            </span>
            <span className="inline-flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-forest" aria-hidden="true" />
              Safe-window aware
            </span>
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-forest" aria-hidden="true" />
              Intelligent matching
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.75, delay: 0.12, ease }}
          className="relative mx-auto w-full max-w-[680px] lg:ml-auto"
        >
          <motion.div
            aria-hidden="true"
            animate={{ y: [0, -7, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -left-5 top-20 z-20 hidden rounded-xl border border-border bg-white p-3.5 shadow-lg sm:block lg:-left-10"
          >
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
              <Clock3 className="h-3.5 w-3.5 text-urgency" />
              Demo safe window
            </div>
            <div className="mt-1 font-mono text-xl font-semibold tracking-tight text-charcoal">
              01:42:18
            </div>
            <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-muted">
              <div className="h-full w-2/3 rounded-full bg-urgency" />
            </div>
          </motion.div>

          <div className="overflow-hidden rounded-[1.65rem] border border-forest/10 bg-white p-2 shadow-[0_28px_90px_-38px_rgba(23,77,56,0.38)] sm:p-3">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-forest px-4 py-3.5 text-ivory sm:px-5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12">
                  <Utensils className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold tracking-tight">
                    Rescue command
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-ivory/65">
                    FoodRescue workflow
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.13em] text-ivory/90">
                Demo preview
              </span>
            </div>

            <div className="p-3 sm:p-4">
              <div className="relative h-36 overflow-hidden rounded-xl sm:h-40">
                <img
                  src={heroKitchenImg}
                  alt="Prepared surplus meals packed for community distribution"
                  className="h-full w-full object-cover"
                  loading="eager"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-charcoal/80 via-charcoal/35 to-transparent" />
                <div className="absolute inset-y-0 left-0 flex max-w-[75%] flex-col justify-end p-4 text-white sm:p-5">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/75">
                    New rescue request
                  </span>
                  <p className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">
                    Freshly prepared meals
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-white/80">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    Caterer · Vadodara
                  </p>
                </div>
                <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-charcoal/45 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-white backdrop-blur-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  Listing structured
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Rescue pipeline
                  </p>
                  <p className="mt-1 text-sm font-semibold text-charcoal">
                    From surplus to safe handover
                  </p>
                </div>
                <span className="rounded-full bg-sage-tint px-2.5 py-1 text-[10px] font-semibold text-forest">
                  3 stages
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="relative rounded-xl border border-forest/15 bg-sage-tint/60 p-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest text-white">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <p className="mt-2 text-[10px] font-semibold text-charcoal sm:text-xs">
                    Food details
                  </p>
                  <p className="mt-0.5 text-[9px] text-muted-foreground">
                    Captured
                  </p>
                </div>
                <div className="relative rounded-xl border border-forest/15 bg-sage-tint/60 p-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest text-white">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <p className="mt-2 text-[10px] font-semibold text-charcoal sm:text-xs">
                    NGO match
                  </p>
                  <p className="mt-0.5 text-[9px] text-muted-foreground">
                    Ranked
                  </p>
                </div>
                <div className="relative rounded-xl border border-border bg-card p-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <p className="mt-2 text-[10px] font-semibold text-charcoal sm:text-xs">
                    Pickup
                  </p>
                  <p className="mt-0.5 text-[9px] text-muted-foreground">
                    Awaiting
                  </p>
                </div>
              </div>

              <div className="mt-3 rounded-xl border border-border bg-[#FCFBF7] p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                    Best-fit receiver · sample profile
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-tint px-2 py-1 text-[9px] font-semibold text-forest">
                    <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                    Verified NGO
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-tint text-forest">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-charcoal">
                      Nearby community kitchen
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Capacity fit · Food compatibility
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-forest px-3 py-2 text-[10px] font-semibold text-white">
                    Offer sent
                  </span>
                </div>
                <div className="mt-3 flex items-start gap-2 border-t border-border pt-3 text-[10px] leading-relaxed text-muted-foreground sm:text-xs">
                  <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-forest" />
                  No response? The offer escalates to the next eligible NGO.
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-forest/[0.045] px-3.5 py-3 text-[10px] font-medium text-muted-foreground sm:text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-forest" />
                  OTP at pickup
                </span>
                <span className="hidden h-4 w-px bg-border sm:block" />
                <span className="inline-flex items-center gap-1.5">
                  <BadgeCheck className="h-3.5 w-3.5 text-forest" />
                  OTP at delivery
                </span>
                <span className="font-semibold text-forest">
                  Traceable handover
                </span>
              </div>
            </div>
          </div>

          <motion.div
            aria-hidden="true"
            animate={{ y: [0, 6, 0] }}
            transition={{
              duration: 5.5,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 0.4,
            }}
            className="absolute -bottom-5 -right-3 z-20 hidden items-center gap-2.5 rounded-xl border border-border bg-white px-3.5 py-3 shadow-lg sm:flex lg:-right-6"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sage-tint text-forest">
              <Truck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[10px] font-semibold text-charcoal">
                Pickup → delivery
              </span>
              <span className="mt-0.5 block text-[9px] text-muted-foreground">
                Two-step OTP verification
              </span>
            </span>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
