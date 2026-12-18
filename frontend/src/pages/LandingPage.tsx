import { MotionConfig } from "framer-motion";
import {
  DemoStatsSection,
  FeaturesSection,
  FinalCtaSection,
  HeroSection,
  HowItWorksSection,
  ImpactSection,
  LandingFooter,
  LandingNavbar,
  RolesSection,
} from "@/components/landing";

export function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-ivory text-charcoal">
        <LandingNavbar />
        <main>
          <HeroSection />
          <DemoStatsSection />
          <HowItWorksSection />
          <RolesSection />
          <FeaturesSection />
          <ImpactSection />
          <FinalCtaSection />
        </main>
        <LandingFooter />
      </div>
    </MotionConfig>
  );
}
