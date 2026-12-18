import { ArrowRight, Building2, CheckCircle2, HandHeart, UtensilsCrossed } from "lucide-react";
import winterHandoffImg from "@/assets/winter-handoff.jpg";
import { LinkButton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { mockImpactMetrics } from "@/data";

const IMPACT_CONTRIBUTIONS = [
  "Reducing avoidable food waste before safe-use deadlines expire",
  "Supporting verified NGOs with capacity-matched meal deliveries",
  "Re-routing unanswered offers automatically before thermal quality drops",
  "Recording donor-to-NGO custody across two independent OTP checkpoints",
];

const PARTICIPATION_ROLES = [
  {
    id: "for-donors",
    title: "For Restaurants, Hotels & Caterers",
    description:
      "Publish end-of-service surplus with safe-use deadlines and verify pickup in seconds.",
    cta: "Start a Food Rescue",
    to: "/donor/new",
    icon: UtensilsCrossed,
  },
  {
    id: "for-ngos",
    title: "For Verified NGOs & Community Kitchens",
    description:
      "Receive AI-ranked offers matched to your daily meal capacity, dietary rules, and holding equipment.",
    cta: "Explore NGO Portal",
    to: "/ngo",
    icon: Building2,
  },
  {
    id: "for-volunteers",
    title: "For Local Volunteers & Couriers",
    description:
      "Claim nearby rescue routes with clear loading instructions, thermal notes, and dual-OTP verification.",
    cta: "Join as Volunteer",
    to: "/volunteer",
    icon: HandHeart,
  },
];

export function ImpactSection() {
  return (
    <section
      id="impact"
      aria-labelledby="impact-heading"
      className="border-t border-border bg-card scroll-mt-20"
    >
      <div className="mx-auto max-w-6xl space-y-14 px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        {/* Header + Illustrative Demo Metrics */}
        <div className="space-y-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl space-y-2">
              <h2
                id="impact-heading"
                className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl"
              >
                Measurable climate and community outcomes
              </h2>
              <p className="text-base text-muted-foreground">
                Structured rescue logistics turn surplus catering and kitchen
                batches into traceable community meals.
              </p>
            </div>
            <Badge variant="secondary" className="w-fit shrink-0">
              Illustrative demo metrics — hackathon simulation
            </Badge>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {mockImpactMetrics.map((metric) => (
              <Card key={metric.id} className="bg-ivory/50 shadow-none">
                <CardHeader className="pb-2">
                  <div className="font-display text-3xl font-medium tracking-tight text-forest tabular-nums sm:text-[2.15rem]">
                    {metric.value}
                  </div>
                  <CardTitle className="text-sm font-semibold">
                    {metric.label}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {metric.context}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Editorial Visual Split */}
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <figure className="overflow-hidden rounded-xl border border-border bg-ivory [box-shadow:var(--shadow-m)]">
              <img
                src={winterHandoffImg}
                alt="Volunteer courier handing an insulated thermal food carrier to a community kitchen coordinator"
                className="aspect-[16/10] w-full object-cover"
              />
            </figure>
          </div>

          <div className="space-y-5 lg:col-span-6">
            <h3 className="font-display text-2xl font-medium tracking-tight text-charcoal sm:text-3xl">
              Built for accountable surplus redistribution
            </h3>
            <p className="text-base leading-relaxed text-muted-foreground">
              Instead of manual phone trees and unverified handoffs, every rescue
              tracks capacity fit, automatic escalation, and thermal compliance
              from kitchen door to shelter desk.
            </p>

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

            <div className="pt-1">
              <LinkButton to="/impact" variant="outline">
                <span>View Impact Analytics</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </LinkButton>
            </div>
          </div>
        </div>

        {/* Donor, NGO, and Volunteer Participation Cards */}
        <div
          id="for-ngos"
          className="grid scroll-mt-24 gap-6 border-t border-border pt-12 md:grid-cols-3"
        >
          {PARTICIPATION_ROLES.map((role) => {
            const Icon = role.icon;
            return (
              <Card
                key={role.id}
                id={role.id === "for-ngos" ? undefined : role.id}
                className="flex flex-col justify-between bg-ivory/45 shadow-none"
              >
                <CardHeader className="gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-tint text-forest">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <CardTitle className="font-display text-xl font-medium">
                    {role.title}
                  </CardTitle>
                  <CardDescription className="text-sm leading-relaxed">
                    {role.description}
                  </CardDescription>
                </CardHeader>
                <CardFooter>
                  <LinkButton
                    to={role.to}
                    variant="outline"
                    className="w-full justify-between"
                  >
                    <span>{role.cta}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </LinkButton>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
