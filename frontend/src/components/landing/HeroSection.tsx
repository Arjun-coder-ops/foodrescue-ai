import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck } from "lucide-react";
import heroKitchenImg from "@/assets/hero-food-rescue.jpg";
import { Button } from "@/components/ui/button";

export function HeroSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pb-20 sm:pt-14 lg:px-8 lg:pb-24 lg:pt-16">
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.19, 1, 0.22, 1] }}
          className="space-y-6 lg:col-span-6"
        >
          <h1 className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-charcoal sm:text-5xl lg:text-[3.35rem]">
            Good Food Deserves a Second Destination.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Rescue surplus food before it goes to waste. Connect donors, verified
            NGOs, and local volunteers to deliver food where it matters most.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg">
              <Link to="/donor/new">
                Donate Surplus Food
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/volunteer">Join as a Volunteer</Link>
            </Button>
          </div>

          <div className="flex items-center gap-2 pt-2 text-xs text-muted-foreground">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-emerald"
              aria-hidden="true"
            />
            <span>
              Dual-OTP handover verification between hospitality donors, volunteers,
              and verified winter kitchens.
            </span>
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
              alt="Culinary staff sealing stainless pans of surplus prepared meals and crates of winter root vegetables for community food rescue"
              className="aspect-[16/10] w-full object-cover"
              loading="eager"
            />
            <figcaption className="flex items-center justify-between border-t border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
              <span>Prepared surplus batch sealed for same-evening pickup</span>
              <span className="font-mono text-forest">Hot-hold 65°C+</span>
            </figcaption>
          </figure>
        </motion.div>
      </div>
    </section>
  );
}
