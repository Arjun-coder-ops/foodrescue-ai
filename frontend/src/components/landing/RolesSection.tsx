import { Link } from "react-router-dom";
import { ArrowRight, Building2, HandHeart, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const ROLES = [
  {
    id: "for-donors",
    title: "Food Donors",
    subtitle: "Restaurants, hotels, caterers, and event organizers",
    description:
      "Turn end-of-service surplus into documented community meals in under two minutes, with automated NGO matching and pickup OTP handoff.",
    cta: "Open Donor Workspace",
    to: "/donor",
    icon: UtensilsCrossed,
  },
  {
    id: "for-ngos",
    title: "NGOs & Community Kitchens",
    subtitle: "Verified shelters, pantries, and meal programs",
    description:
      "Receive surplus alerts matched to your dietary requirements, nightly meal demand, and chilled or hot-holding storage capacity.",
    cta: "Explore NGO Matching",
    to: "/ngo",
    icon: Building2,
  },
  {
    id: "for-volunteers",
    title: "Volunteers",
    subtitle: "Local couriers and community rescue drivers",
    description:
      "Accept nearby winter rescue routes with clear pickup windows, thermal carrier guidance, and dual-OTP delivery verification.",
    cta: "Join as a Volunteer",
    to: "/volunteer",
    icon: HandHeart,
  },
];

export function RolesSection() {
  return (
    <section className="border-y border-border bg-sage-tint/45">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
            Built for every partner in the rescue chain
          </h2>
          <p className="text-base text-muted-foreground">
            Dedicated workflows for donors, receiving kitchens, and local
            volunteers—coordinated under one verified platform.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {ROLES.map((role) => {
            const Icon = role.icon;
            return (
              <Card
                key={role.id}
                id={role.id}
                className="flex scroll-mt-24 flex-col justify-between"
              >
                <div>
                  <CardHeader className="gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-sage-tint text-forest">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <CardTitle className="text-lg">{role.title}</CardTitle>
                      <CardDescription>{role.subtitle}</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {role.description}
                    </p>
                  </CardContent>
                </div>
                <CardFooter className="pt-2">
                  <Button asChild variant="outline" className="w-full justify-between">
                    <Link to={role.to}>
                      <span>{role.cta}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
