import { ArrowRight, Building2, HandHeart, UtensilsCrossed } from "lucide-react";
import heroKitchenImg from "@/assets/hero-food-rescue.jpg";
import ngoKitchenImg from "@/assets/ngo-kitchen.jpg";
import winterHandoffImg from "@/assets/winter-handoff.jpg";
import { LinkButton } from "@/components/common";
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
    eyebrow: "Food donors",
    title: "Restaurants, hotels, caterers & events",
    description:
      "Publish unserved trays or fresh surplus in under two minutes with safe-use windows and donor-side pickup OTP verification.",
    cta: "Donate Surplus Food",
    to: "/donor",
    icon: UtensilsCrossed,
    image: heroKitchenImg,
    imageAlt: "Hospitality kitchen team packing stainless surplus food trays",
  },
  {
    id: "for-ngos",
    eyebrow: "NGOs & community kitchens",
    title: "Verified shelters & meal programs",
    description:
      "Accept AI-matched donations aligned to dietary needs, evening capacity, and cold or hot holding equipment.",
    cta: "Explore NGO Matching",
    to: "/ngo",
    icon: Building2,
    image: ngoKitchenImg,
    imageAlt: "Community kitchen staff arranging warm vegetable stew bowls",
  },
  {
    id: "for-volunteers",
    eyebrow: "Volunteers",
    title: "Local collection & delivery drivers",
    description:
      "Claim nearby winter rescue routes with clear pickup deadlines, thermal carrier notes, and dual-OTP handover confirmation.",
    cta: "Become a Volunteer",
    to: "/volunteer",
    icon: HandHeart,
    image: winterHandoffImg,
    imageAlt: "Volunteer courier handing a thermal food carrier to a shelter coordinator",
  },
];

export function RolesSection() {
  return (
    <section className="border-y border-border bg-sage-tint/45">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
            Three roles coordinated on one rescue network
          </h2>
          <p className="text-base text-muted-foreground">
            Clear workflows tailored to donors, verified community kitchens, and
            local volunteers.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {ROLES.map((role) => {
            const Icon = role.icon;
            return (
              <Card
                key={role.id}
                id={role.id}
                className="flex scroll-mt-24 flex-col justify-between overflow-hidden"
              >
                <div>
                  <div className="border-b border-border bg-ivory">
                    <img
                      src={role.image}
                      alt={role.imageAlt}
                      className="aspect-[16/10] w-full object-cover"
                    />
                  </div>
                  <CardHeader className="gap-2 pb-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-forest">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{role.eyebrow}</span>
                    </div>
                    <CardTitle className="text-lg">{role.title}</CardTitle>
                    <CardDescription>{role.description}</CardDescription>
                  </CardHeader>
                </div>
                <CardContent className="pt-0" />
                <CardFooter className="pt-0">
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
