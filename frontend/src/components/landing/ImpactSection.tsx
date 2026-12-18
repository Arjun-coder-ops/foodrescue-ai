import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import winterHandoffImg from "@/assets/winter-handoff.jpg";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const IMPACT_POINTS = [
  "Prioritizes prepared hot meals and perishable produce before winter service windows close.",
  "Verifies every kilogram diverted through dual-OTP pickup and delivery confirmations.",
  "Tracks estimated landfill methane avoidance and meals served per verified NGO partner.",
];

export function ImpactSection() {
  return (
    <section
      id="impact"
      className="border-t border-border bg-card scroll-mt-20"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
        <div className="lg:col-span-6">
          <figure className="overflow-hidden rounded-xl border border-border bg-ivory [box-shadow:var(--shadow-m)]">
            <img
              src={winterHandoffImg}
              alt="Volunteer courier handing an insulated thermal food carrier to a community kitchen coordinator at twilight"
              className="aspect-[4/3] w-full object-cover"
              loading="lazy"
            />
          </figure>
        </div>

        <div className="space-y-6 lg:col-span-6">
          <Badge variant="secondary">Demo impact model</Badge>
          <h2 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
            Measurable winter sustainability, verified at every handover
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground">
            Food waste is both a climate burden and a missed meal. FoodRescue AI
            connects hospitality surplus directly to neighborhood warming centers
            with transparent accountability.
          </p>

          <ul className="space-y-3">
            {IMPACT_POINTS.map((point) => (
              <li
                key={point}
                className="flex items-start gap-2.5 text-sm text-charcoal"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <Button asChild variant="outline">
              <Link to="/impact">
                View Impact Analytics Module
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
