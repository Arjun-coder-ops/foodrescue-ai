import { ArrowRight, Building2, HandHeart, UtensilsCrossed } from "lucide-react";
import donorKitchenImg from "@/assets/stitch-donors.jpg";
import ngoKitchenImg from "@/assets/stitch-ngos.jpg";
import volunteerHandoffImg from "@/assets/stitch-volunteers.jpg";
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
      "Create a listing with food details, allergens, storage needs, and a donor-provided safe-use window.",
    cta: "Sign in",
    to: "/auth/sign-in",
    icon: UtensilsCrossed,
    image: donorKitchenImg,
    imageAlt: "Kitchen team packing prepared surplus meals for rescue",
  },
  {
    id: "for-ngos",
    eyebrow: "NGOs & community kitchens",
    title: "Verified shelters & meal programs",
    description:
      "Review shared food offers when the secured records service is available.",
    cta: "Sign in",
    to: "/auth/sign-in",
    icon: Building2,
    image: ngoKitchenImg,
    imageAlt: "Community kitchen volunteers sorting vegetables and meal trays",
  },
  {
    id: "for-volunteers",
    eyebrow: "Volunteers",
    title: "Local collection & delivery drivers",
    description:
      "Coordinate collection and delivery routes after a partner shares a rescue record.",
    cta: "Sign in",
    to: "/auth/sign-in",
    icon: HandHeart,
    image: volunteerHandoffImg,
    imageAlt: "Volunteer loading insulated food carriers for delivery",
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
