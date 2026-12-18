import { Link } from "react-router-dom";
import { Leaf } from "lucide-react";

export function LandingFooter() {
  return (
    <footer className="border-t border-border bg-ivory">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link to="/" className="inline-flex items-center gap-2 text-charcoal">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest text-ivory">
                <Leaf className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold tracking-tight">
                FoodRescue AI
              </span>
            </Link>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Connecting restaurants, hotels, caterers, and event organizers
              with verified NGOs and volunteers to rescue surplus winter food
              before it expires.
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-charcoal">Navigation</h3>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li>
                <a href="#how-it-works" className="hover:text-forest">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#impact" className="hover:text-forest">
                  Our Impact
                </a>
              </li>
              <li>
                <Link to="/overview" className="hover:text-forest">
                  Starter Workspace
                </Link>
              </li>
              <li>
                <Link to="/auth/sign-in" className="hover:text-forest">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-charcoal">
              Donors &amp; NGOs
            </h3>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li>
                <Link to="/donor" className="hover:text-forest">
                  Food Donors Portal
                </Link>
              </li>
              <li>
                <Link to="/donor/new" className="hover:text-forest">
                  Donate Surplus Food
                </Link>
              </li>
              <li>
                <Link to="/ngo" className="hover:text-forest">
                  NGOs &amp; Community Kitchens
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-charcoal">
              Volunteer Logistics
            </h3>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li>
                <Link to="/volunteer" className="hover:text-forest">
                  Become a Volunteer
                </Link>
              </li>
              <li>
                <Link to="/pickups" className="hover:text-forest">
                  Pickup Dispatch Routes
                </Link>
              </li>
              <li>
                <Link to="/impact" className="hover:text-forest">
                  Impact Analytics
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-6 text-xs text-muted-foreground">
          <span>
            FoodRescue AI — Intelligent Winter Food Rescue
          </span>
          <span>
            Hackathon project prototype · All figures shown are illustrative demo
            data
          </span>
        </div>
      </div>
    </footer>
  );
}
