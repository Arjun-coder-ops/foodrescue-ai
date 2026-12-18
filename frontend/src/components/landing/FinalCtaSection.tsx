import { ArrowRight } from "lucide-react";
import { LinkButton } from "@/components/common";

export function FinalCtaSection() {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="bg-forest text-ivory"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:px-8 lg:py-20">
        <div className="max-w-2xl space-y-3">
          <h2
            id="final-cta-heading"
            className="font-display text-3xl font-medium tracking-tight text-ivory sm:text-4xl"
          >
            Ready to beat the clock on food waste?
          </h2>
          <p className="text-base leading-relaxed text-ivory/80">
            Join restaurants, caterers, verified NGOs, and local volunteers
            building a faster, accountable food rescue network.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LinkButton
            to="/donor/new"
            size="lg"
            className="bg-ivory text-forest hover:bg-sage-tint"
          >
            <span>Start a Food Rescue</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </LinkButton>
          <LinkButton
            to="/ngo"
            size="lg"
            variant="outline"
            className="border-ivory/35 bg-transparent text-ivory hover:bg-ivory/10 hover:text-ivory"
          >
            Partner as NGO
          </LinkButton>
          <LinkButton
            to="/volunteer"
            size="lg"
            variant="outline"
            className="border-ivory/35 bg-transparent text-ivory hover:bg-ivory/10 hover:text-ivory"
          >
            Join as Volunteer
          </LinkButton>
        </div>
      </div>
    </section>
  );
}
