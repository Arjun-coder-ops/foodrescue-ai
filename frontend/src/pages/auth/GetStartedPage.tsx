import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, HandHeart, Leaf, Mail } from "lucide-react";
import volunteerImage from "@/assets/stitch-volunteers.jpg";
import { LinkButton } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function GetStartedPage() {
  return (
    <main className="min-h-svh bg-background px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold">
            <Leaf className="h-4 w-4 text-primary" aria-hidden="true" />
            FoodRescue AI
          </Link>
          <LinkButton to="/" variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Home
          </LinkButton>
        </header>

        <section className="mt-8 grid overflow-hidden rounded-xl border border-border bg-card shadow-sm lg:min-h-[560px] lg:grid-cols-[1.05fr_0.95fr]">
          <div className="relative min-h-64 bg-charcoal text-primary-foreground lg:min-h-full">
            <img
              src={volunteerImage}
              alt="Volunteers handling food together"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-charcoal/60" />
            <div className="relative flex h-full min-h-64 flex-col justify-end p-6 sm:p-10 lg:p-12">
              <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary-foreground/15">
                <HandHeart className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="max-w-lg font-display text-3xl font-medium leading-tight sm:text-4xl">
                Join a safer food rescue network.
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-primary-foreground/90 sm:text-base">
                Donor, kitchen, and volunteer access is issued by an organization coordinator.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center p-5 sm:p-10 lg:p-12">
            <Card className="w-full max-w-md border-0 shadow-none">
              <CardHeader className="px-0">
                <CardTitle className="font-display text-2xl font-medium">
                  Access by invitation
                </CardTitle>
                <CardDescription>
                  Self-registration is closed. Your workspace is assigned by your invitation.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 px-0">
                <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-4">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Ask your FoodRescue coordinator to provision your account and send a temporary password.
                  </p>
                </div>
                <LinkButton to="/auth/sign-in" className="w-full justify-between">
                  I have an invitation
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </main>
  );
}
