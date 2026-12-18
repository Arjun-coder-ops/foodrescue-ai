import { Link } from "react-router-dom";
import { Leaf } from "lucide-react";

const FOOTER_LINKS = [
  { label: "Workspace Overview", to: "/overview" },
  { label: "Donor Surplus", to: "/donor" },
  { label: "NGO Matching", to: "/ngo" },
  { label: "Pickup Dispatch", to: "/pickups" },
  { label: "Impact Analytics", to: "/impact" },
  { label: "Volunteer Sign-Up", to: "/volunteer" },
];

export function LandingFooter() {
  return (
    <footer className="border-t border-border bg-ivory">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 text-charcoal">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-forest text-ivory">
              <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight">
              FoodRescue AI
            </span>
          </Link>
          <p className="text-xs text-muted-foreground">
            Intelligent Winter Food Rescue · Frontend Hackathon Starter (Demo data
            only)
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap gap-x-6 gap-y-2"
        >
          {FOOTER_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-forest"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
