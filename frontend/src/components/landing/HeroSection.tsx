import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck } from "lucide-react";
import heroKitchenImg from "@/assets/stitch-hero-kitchen.jpg";
import { LinkButton } from "@/components/common";

export function HeroSection() {
  return (
    <section className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-6xl items-center px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.19, 1, 0.22, 1] }}
          className="space-y-6 lg:col-span-6"
        >
          <h1 className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-charcoal sm:text-5xl lg:text-[3.35rem]">
            Rescue surplus food before it expires.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Deadline-aware matching connects donor kitchens to verified NGOs
            and local volunteers before safe-use windows close.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <LinkButton to="/auth/sign-in" size="lg">
              Post surplus food
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </LinkButton>
            <LinkButton to="/get-started" variant="outline" size="lg">
              Join a rescue route
            </LinkButton>
          </div>

          <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-medium text-charcoal [box-shadow:var(--shadow-s)]">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-emerald"
              aria-hidden="true"
            />
            <span>Invitation-only partner accounts.</span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.19, 1, 0.22, 1] }}
          className="lg:col-span-6"
        >
          <figure className="overflow-hidden rounded-xl border border-border bg-card [box-shadow:var(--shadow-m)]">
            <img
              src={heroKitchenImg}
              alt="Kitchen staff preparing surplus meals and fresh produce in stainless trays"
              className="aspect-[16/10] w-full object-cover"
              loading="eager"
            />
            <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
              <span>Surplus prepared for community pickup</span>
              <span className="font-medium text-forest">Food prepared for collection</span>
            </figcaption>
          </figure>
        </motion.div>
      </div>
    </section>
  );
}
