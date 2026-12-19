import { useState } from "react"
import { Link } from "react-router-dom"
import { MotionConfig, motion } from "framer-motion"
import {
  ArrowRight,
  Building2,
  HandHeart,
  Leaf,
  Menu,
  PackagePlus,
} from "lucide-react"
import heroImage from "@/assets/stitch-hero-kitchen.jpg"
import donorImage from "@/assets/stitch-donors.jpg"
import ngoImage from "@/assets/stitch-ngos.jpg"
import volunteerImage from "@/assets/stitch-volunteers.jpg"
import { LinkButton } from "@/components/common"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const ROLES = [
  {
    value: "donor",
    label: "Food donors",
    title: "Turn a surplus batch into meals",
    description:
      "Record quantities, allergens, storage needs, and safe-use times.",
    image: donorImage,
    alt: "Kitchen team packing prepared surplus meals",
    icon: PackagePlus,
    action: "List surplus food",
    to: "/auth/sign-in",
  },
  {
    value: "kitchen",
    label: "Community kitchens",
    title: "Match safe food to local need",
    description: "Review offers after shared rescue records are connected.",
    image: ngoImage,
    alt: "Community kitchen volunteers preparing food",
    icon: Building2,
    action: "Review food matches",
    to: "/auth/sign-in",
  },
  {
    value: "volunteer",
    label: "Volunteers",
    title: "Move food safely between partners",
    description: "Coordinate pickups once shared rescue records are available.",
    image: volunteerImage,
    alt: "Volunteer loading insulated food carriers",
    icon: HandHeart,
    action: "Join a route",
    to: "/auth/sign-in",
  },
]

function PublicNav() {
  const [open, setOpen] = useState(false)

  return (
    <header className="relative z-40 bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-md text-forest focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary">
            <Leaf className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-foreground">
            FoodRescue AI
          </span>
        </Link>

        <div className="ml-auto flex items-center gap-2">
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-7 md:flex"
          >
            <a
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              href="#how-it-works"
            >
              How it works
            </a>
            <a
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              href="#roles"
            >
              Partner roles
            </a>
          </nav>
          <LinkButton
            to="/auth/sign-in"
            variant="ghost"
            size="sm"
            className="hidden text-foreground hover:bg-secondary sm:inline-flex"
          >
            Sign in
          </LinkButton>
          <LinkButton to="/get-started" size="sm">
            Get started
          </LinkButton>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Open navigation menu"
                  className="text-foreground hover:bg-secondary md:hidden"
                />
              }
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="right" className="flex w-80 flex-col">
              <SheetHeader>
                <SheetTitle>Explore FoodRescue</SheetTitle>
                <SheetDescription>
                  Choose how you want to take part.
                </SheetDescription>
              </SheetHeader>
              <nav
                aria-label="Public navigation"
                className="flex flex-1 flex-col gap-2 py-6"
              >
                <a
                  className="rounded-lg px-3 py-2 text-sm hover:bg-muted"
                  href="#roles"
                  onClick={() => setOpen(false)}
                >
                  Find your role
                </a>
                <a
                  className="rounded-lg px-3 py-2 text-sm hover:bg-muted"
                  href="#how-it-works"
                  onClick={() => setOpen(false)}
                >
                  How it works
                </a>
              </nav>
              <LinkButton
                to="/auth/sign-in"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Sign in
              </LinkButton>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}

export function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-background text-foreground">
        <PublicNav />
        <main>
          <section className="overflow-hidden bg-background">
            <div className="mx-auto grid w-full max-w-7xl items-center gap-9 px-4 pt-8 pb-12 sm:px-6 sm:pb-16 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[1.02fr_0.98fr] lg:gap-12 lg:px-8 lg:py-12">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="max-w-2xl"
              >
                <h1 className="max-w-[15ch] font-display text-[clamp(3rem,6.1vw,5.5rem)] leading-[0.98] font-medium tracking-tight text-charcoal">
                  Good food deserves a{" "}
                  <span className="text-forest">second table.</span>
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  A practical way for local kitchens and community partners to
                  coordinate surplus food rescue.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <LinkButton to="/auth/sign-in" size="lg">
                    List surplus food
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </LinkButton>
                  <LinkButton to="/get-started" variant="outline" size="lg">
                    Access by invitation
                  </LinkButton>
                </div>
              </motion.div>
              <div className="relative mx-auto w-full max-w-2xl lg:ml-auto">
                <img
                  src={heroImage}
                  alt="Kitchen team preparing fresh food for service"
                  className="aspect-[1.12] w-full rounded-2xl object-cover sm:aspect-[1.35] lg:aspect-[0.9]"
                  fetchPriority="high"
                />
              </div>
            </div>
          </section>

          <section
            id="how-it-works"
            aria-labelledby="workflow-title"
            className="scroll-mt-8 bg-card px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-20"
          >
            <div className="mx-auto grid max-w-7xl gap-9 lg:grid-cols-[0.82fr_1.18fr] lg:gap-14">
              <div className="max-w-md">
                <h2
                  id="workflow-title"
                  className="font-display text-3xl font-medium tracking-tight sm:text-4xl"
                >
                  One clear route from surplus to meal
                </h2>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                  Donor listings are local. Shared matching and handoffs await
                  backend integration.
                </p>
              </div>
              <ol className="grid gap-x-6 gap-y-8 sm:grid-cols-2">
                {[
                  {
                    number: "01",
                    title: "List surplus",
                    description: "Share food details and its safe-use window.",
                  },
                  {
                    number: "02",
                    title: "Review a match",
                    description: "A partner reviews fit, capacity, and timing.",
                  },
                  {
                    number: "03",
                    title: "Confirm handoffs",
                    description: "A volunteer collects the accepted batch.",
                  },
                  {
                    number: "04",
                    title: "Record the outcome",
                    description: "Both partners confirm the handoff.",
                  },
                ].map((step) => (
                  <li
                    key={step.number}
                    className="flex h-full flex-col border-t border-border pt-4"
                  >
                    <span className="font-mono text-sm text-forest tabular-nums">
                      {step.number}
                    </span>
                    <h3 className="mt-3 font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <section
            id="roles"
            aria-labelledby="roles-title"
            className="scroll-mt-8 px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-24"
          >
            <div className="mx-auto max-w-5xl">
              <div className="mx-auto max-w-2xl text-center">
                <h2
                  id="roles-title"
                  className="font-display text-3xl font-medium tracking-tight sm:text-4xl"
                >
                  Find your place in the rescue network
                </h2>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                  Choose a role to see how local surplus can move.
                </p>
              </div>

              <Tabs defaultValue="donor" className="mt-8">
                <TabsList className="mx-auto flex h-auto w-full max-w-2xl justify-center rounded-xl sm:rounded-full">
                  {ROLES.map((role) => (
                    <TabsTrigger
                      key={role.value}
                      value={role.value}
                      className="min-h-10 flex-1 px-2 text-xs whitespace-normal sm:px-4 sm:text-sm"
                    >
                      {role.label}
                    </TabsTrigger>
                  ))}
                </TabsList>

                {ROLES.map((role) => {
                  const Icon = role.icon

                  return (
                    <TabsContent key={role.value} value={role.value}>
                      <Card className="overflow-hidden">
                        <div className="grid md:grid-cols-[0.9fr_1.1fr]">
                          <img
                            src={role.image}
                            alt={role.alt}
                            className="aspect-[16/10] w-full object-cover md:aspect-auto md:h-full md:min-h-80"
                            loading="lazy"
                          />
                          <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
                            <CardHeader className="p-0">
                              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-tint text-forest">
                                <Icon className="h-5 w-5" aria-hidden="true" />
                              </span>
                              <h3 className="mt-5 font-display text-2xl font-medium sm:text-3xl">
                                {role.title}
                              </h3>
                              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                                {role.description}
                              </p>
                            </CardHeader>
                            <CardContent className="mt-6 p-0">
                              <LinkButton to={role.to}>
                                {role.action}
                                <ArrowRight
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </LinkButton>
                            </CardContent>
                          </div>
                        </div>
                      </Card>
                    </TabsContent>
                  )
                })}
              </Tabs>
            </div>
          </section>
        </main>

        <footer className="bg-charcoal px-4 py-12 text-primary-foreground sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div className="space-y-4">
              <Link
                to="/"
                className="inline-flex items-center gap-2 text-sm font-semibold"
              >
                <Leaf
                  className="h-4 w-4 text-emerald-tint"
                  aria-hidden="true"
                />
                FoodRescue AI
              </Link>
              <p className="max-w-xs text-sm leading-relaxed text-primary-foreground/70">
                Connect surplus food with local community kitchens and
                volunteers.
              </p>
            </div>
            <nav aria-label="Explore">
              <h2 className="text-sm font-semibold">Explore</h2>
              <ul className="mt-4 space-y-3 text-sm text-primary-foreground/75">
                <li>
                  <a
                    className="hover:text-primary-foreground"
                    href="#how-it-works"
                  >
                    How it works
                  </a>
                </li>
                <li>
                  <a className="hover:text-primary-foreground" href="#roles">
                    Partner roles
                  </a>
                </li>
              </ul>
            </nav>
            <nav aria-label="Workspaces">
              <h2 className="text-sm font-semibold">Workspaces</h2>
              <ul className="mt-4 space-y-3 text-sm text-primary-foreground/75">
                <li>
                  <Link
                    className="hover:text-primary-foreground"
                    to="/auth/sign-in"
                  >
                    Donor
                  </Link>
                </li>
                <li>
                  <Link
                    className="hover:text-primary-foreground"
                    to="/auth/sign-in"
                  >
                    Community kitchen
                  </Link>
                </li>
                <li>
                  <Link
                    className="hover:text-primary-foreground"
                    to="/auth/sign-in"
                  >
                    Volunteer
                  </Link>
                </li>
              </ul>
            </nav>
            <div className="space-y-3">
              <h2 className="text-sm font-semibold">Partner access</h2>
              <p className="text-sm leading-relaxed text-primary-foreground/70">
                Accounts are provisioned by your organization coordinator.
              </p>
              <LinkButton
                to="/auth/sign-in"
                variant="outline"
                className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
              >
                Sign in
              </LinkButton>
            </div>
          </div>
          <div className="mx-auto mt-10 flex max-w-7xl flex-col gap-2 border-t border-primary-foreground/20 pt-5 text-xs text-primary-foreground/60 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} FoodRescue AI</p>
            <p>Food safety and partner verification remain human-reviewed.</p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  )
}
