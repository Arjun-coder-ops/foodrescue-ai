import { ArrowRight, CheckCircle2 } from "lucide-react";
import winterHandoffImg from "@/assets/winter-handoff.jpg";
import { LinkButton } from "@/components/common";
import { Badge } from "@/components/ui/badge";

const IMPACT_CONTRIBUTIONS = [
  "Reducing avoidable food waste before safe-use deadlines expire",
  "Supporting community kitchens with predictable evening meal supply",
  "Improving donation logistics through structured NGO capacity matching",
  "Making food transfers traceable from donor kitchen to NGO receiving desk",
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
            />
          </figure>
        </div>

        <div className="space-y-6 lg:col-span-6">
          <h2 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
            Every rescued tray keeps nutritious meals out of landfills
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground">
            Winter hospitality surplus often goes uncollected simply because
            kitchens lack fast coordination. FoodRescue AI turns scattered
            phone calls into a traceable community logistics network.
          </p>
          <Badge variant="secondary">Sustainability & accountability</Badge>

          <ul className="space-y-3">
            {IMPACT_CONTRIBUTIONS.map((point) => (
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
            <LinkButton to="/impact" variant="outline">
              Explore Our Impact
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </LinkButton>
          </div>
        </div>
      </div>
    </section>
  );
}
