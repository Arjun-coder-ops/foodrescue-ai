import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function FinalCtaSection() {
  return (
    <section className="bg-forest text-ivory">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:px-8 lg:py-20">
        <div className="max-w-2xl space-y-3">
          <h2 className="font-display text-3xl font-medium tracking-tight text-ivory sm:text-4xl">
            Ready to route tonight&apos;s surplus to a community kitchen?
          </h2>
          <p className="text-base text-ivory/80">
            Start as a donor, verified NGO, or local volunteer—or inspect the
            starter module workspace built for our four-person hackathon team.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            asChild
            size="lg"
            className="bg-ivory text-forest hover:bg-sage-tint"
          >
            <Link to="/donor/new">
              Donate Surplus Food
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="border-ivory/35 bg-transparent text-ivory hover:bg-ivory/10"
          >
            <Link to="/overview">Explore Workspace</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
