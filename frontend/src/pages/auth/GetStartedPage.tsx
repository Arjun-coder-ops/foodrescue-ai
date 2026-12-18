import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  HandHeart,
  Leaf,
  PackagePlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const ROLE_OPTIONS = [
  {
    title: "Donate Surplus Food",
    description: "Restaurants, hotels, caterers, and event organizers.",
    to: "/donor/new",
    icon: PackagePlus,
  },
  {
    title: "Verified NGO / Kitchen",
    description: "Review AI-matched surplus offers and manage intake.",
    to: "/ngo",
    icon: Building2,
  },
  {
    title: "Join as a Volunteer",
    description: "Claim nearby winter pickups with dual-OTP verification.",
    to: "/volunteer",
    icon: HandHeart,
  },
];

export function GetStartedPage() {
  return (
    <div className="min-h-svh bg-ivory px-4 py-12 text-charcoal sm:px-6">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-charcoal">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest text-ivory">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold">FoodRescue AI</span>
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to home
            </Link>
          </Button>
        </div>

        <div className="space-y-2">
          <Badge variant="secondary">Onboarding placeholder</Badge>
          <h1 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
            Select your FoodRescue AI role
          </h1>
          <p className="text-base text-muted-foreground">
            Choose a starter module to explore the frontend architecture while
            role onboarding is built out.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {ROLE_OPTIONS.map((role) => {
            const Icon = role.icon;
            return (
              <Card key={role.to} className="flex flex-col justify-between">
                <CardHeader className="gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-tint text-forest">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <CardTitle className="text-base">{role.title}</CardTitle>
                    <CardDescription>{role.description}</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button asChild variant="outline" className="w-full justify-between">
                    <Link to={role.to}>
                      <span>Open route</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
