import { ArrowRight } from "lucide-react";
import { LinkButton } from "@/components/common";

export function FinalCtaSection() {
  return (
    <section className="bg-forest text-ivory">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:px-8 lg:py-20">
        <div className="max-w-2xl space-y-3">
          <h2 className="font-display text-3xl font-medium tracking-tight text-ivory sm:text-4xl">
            One rescued meal can make a difference.
          </h2>
          <p className="text-base text-ivory/80">
            Turn surplus food into meaningful community impact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LinkButton
            to="/get-started"
            size="lg"
            className="bg-ivory text-forest hover:bg-sage-tint"
          >
            Start Rescuing Food
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </LinkButton>
          <LinkButton
            to="/auth/sign-in"
            size="lg"
            variant="outline"
            className="border-ivory/35 bg-transparent text-ivory hover:bg-ivory/10"
          >
            Join as Volunteer
          </LinkButton>
        </div>
      </div>
    </section>
  );
}
