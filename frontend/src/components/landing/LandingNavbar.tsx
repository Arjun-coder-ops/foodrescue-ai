import { useState } from "react";
import { Link } from "react-router-dom";
import { Leaf, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useScrolled } from "@/hooks";
import { cn } from "@/lib/utils";

const SECTION_LINKS = [
  { label: "How It Works", href: "#how-it-works" },
  { label: "Our Impact", href: "#impact" },
  { label: "For NGOs", href: "#for-ngos" },
  { label: "For Volunteers", href: "#for-volunteers" },
];

export function LandingNavbar() {
  const [open, setOpen] = useState(false);
  const scrolled = useScrolled(12);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full transition-[background-color,border-color,box-shadow] duration-base",
        scrolled
          ? "border-b border-border bg-ivory/95 backdrop-blur-md [box-shadow:var(--shadow-s)]"
          : "border-b border-transparent bg-ivory/80 backdrop-blur-sm"
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest text-ivory">
            <Leaf className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight text-charcoal">
            FoodRescue AI
          </span>
        </Link>

        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-7 lg:flex"
        >
          {SECTION_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-muted-foreground transition-colors duration-fast hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <Button asChild variant="ghost" size="sm">
            <Link to="/auth/sign-in">Sign In</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/get-started">Get Started</Link>
          </Button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link to="/get-started">Get Started</Link>
          </Button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Open menu"
                />
              }
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="right" className="flex w-72 flex-col p-6">
              <SheetHeader className="border-b border-border pb-4">
                <SheetTitle className="flex items-center gap-2 text-left text-base">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-forest text-ivory">
                    <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  FoodRescue AI
                </SheetTitle>
              </SheetHeader>

              <nav
                aria-label="Mobile navigation"
                className="flex flex-1 flex-col gap-2 py-6"
              >
                {SECTION_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage-tint"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              <div className="flex flex-col gap-2 border-t border-border pt-4">
                <Button asChild variant="outline" className="w-full">
                  <Link to="/auth/sign-in" onClick={() => setOpen(false)}>
                    Sign In
                  </Link>
                </Button>
                <Button asChild className="w-full">
                  <Link to="/get-started" onClick={() => setOpen(false)}>
                    Get Started
                  </Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
