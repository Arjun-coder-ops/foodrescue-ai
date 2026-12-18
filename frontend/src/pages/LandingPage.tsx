import { MotionConfig } from "framer-motion";
import {
  FeaturesSection,
  FinalCtaSection,
  HeroSection,
  HowItWorksSection,
  ImpactSection,
  ImpactStrip,
  LandingFooter,
  LandingNavbar,
  RolesSection,
  VerificationSection,
} from "@/components/landing";

export function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-ivory text-charcoal">
        <LandingNavbar />
        <main>
          <HeroSection />
          <ImpactStrip />
          <HowItWorksSection />
          <RolesSection />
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
