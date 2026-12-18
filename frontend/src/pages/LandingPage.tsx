import { MotionConfig } from "framer-motion";
import {
  EscalationSection,
  FeaturesSection,
  FinalCtaSection,
  HeroSection,
  HowItWorksSection,
  ImpactSection,
  LandingFooter,
  LandingNavbar,
  MatchingSection,
  ProductShowcaseSection,
  VerificationSection,
} from "@/components/landing";

export function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-ivory text-charcoal">
        <LandingNavbar />
        <main>
          <HeroSection />
          <ProductShowcaseSection />
          <HowItWorksSection />
          <MatchingSection />
          <EscalationSection />
          <FeaturesSection />
          <VerificationSection />
          <ImpactSection />
          <FinalCtaSection />
        </main>
        <LandingFooter />
      </div>
    </MotionConfig>
  );
}
