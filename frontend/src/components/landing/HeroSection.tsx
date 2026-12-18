import { motion } from "framer-motion";
import { ArrowRight, Clock, ShieldCheck, Thermometer } from "lucide-react";
import heroKitchenImg from "@/assets/hero-food-rescue.jpg";
import { LinkButton } from "@/components/common";
import { Badge } from "@/components/ui/badge";

const TRUST_SIGNALS = [
  {
    label: "Dual-OTP chain of custody",
    icon: ShieldCheck,
  },
  {
    label: "Automatic safe-window escalation",
    icon: Clock,
  },
  {
    label: "65°C+ thermal handoff tracking",
    icon: Thermometer,
  },
];

export function HeroSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pb-20 sm:pt-14 lg:px-8 lg:pb-24 lg:pt-16">
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.19, 1, 0.22, 1] }}
          className="space-y-6 lg:col-span-7"
        >
          <h1 className="font-display text-4xl font-medium leading-[1.06] tracking-tight text-charcoal sm:text-5xl lg:text-[3.5rem]">
            Surplus food has a deadline. We built the system to beat it.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            FoodRescue AI connects restaurants, hotels, caterers, and event
            organizers with verified NGOs and local volunteers—matching batches
            in seconds, escalating unanswered offers automatically, and
            verifying every handoff with dual OTPs.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <LinkButton to="/donor/new" size="lg">
              <span>Start a Food Rescue</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </LinkButton>
            <LinkButton to="/volunteer" variant="outline" size="lg">
              Join as Volunteer
            </LinkButton>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-border pt-5 text-xs font-medium text-muted-foreground">
            {TRUST_SIGNALS.map((signal) => {
              const Icon = signal.icon;
              return (
                <div key={signal.label} className="flex items-center gap-2">
                  <Icon
                    className="h-4 w-4 shrink-0 text-emerald"
                    aria-hidden="true"
                  />
                  <span>{signal.label}</span>
                </div>
              );
            })}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.19, 1, 0.22, 1] }}
          className="lg:col-span-5"
        >
          <figure className="relative overflow-hidden rounded-xl border border-border bg-card [box-shadow:var(--shadow-m)]">
            <img
              src={heroKitchenImg}
              alt="Culinary staff sealing stainless pans of surplus prepared meals for community food rescue"
              className="aspect-[4/4.3] w-full object-cover"
              loading="eager"
            />
            <figcaption className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card/95 px-3.5 py-2.5 [box-shadow:var(--shadow-s)]">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-charcoal">
                  Batch #FR-2048 sealed for dispatch
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="font-mono tabular-nums">Hot-hold 65°C</span>
                  <span>Safe window 02h 14m</span>
                </div>
              </div>
              <Badge variant="success">Verified</Badge>
            </figcaption>
          </figure>
        </motion.div>
      </div>
    </section>
  );
}
