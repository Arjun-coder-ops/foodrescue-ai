import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  Leaf,
  PackagePlus,
  Plus,
  ShieldCheck,
  Truck,
  Utensils,
} from "lucide-react";
import { MetricTile, PageHeader } from "@/components/common";
import { DonorListingTable } from "@/components/donor";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { mockFoodListings, mockImpactMetrics } from "@/data";

const MODULE_LINKS = [
  {
    title: "Donor Surplus",
    description: "Publish hotel, restaurant, and event surplus before expiry.",
    to: "/donor",
    icon: PackagePlus,
  },
  {
    title: "NGO Matching",
    description: "Review verified shelters and AI-scored rescue pairings.",
    to: "/ngo",
    icon: Building2,
  },
  {
    title: "Pickup Dispatch",
    description: "Track insulated vans, thermal logs, and handoff checkpoints.",
    to: "/pickups",
    icon: Truck,
  },
  {
    title: "Impact Analytics",
    description: "Measure meals rescued, diverted weight, and CO₂e savings.",
    to: "/impact",
    icon: Leaf,
  },
];

const METRIC_ICONS = [Utensils, PackagePlus, Leaf, ShieldCheck];

export function OverviewPage() {
  return (
    <>
      <PageHeader
        title="Winter Food Rescue Overview"
        description="Coordinate surplus batches from hospitality kitchens to verified winter shelters before expiry."
        action={
          <Button asChild>
            <Link to="/donor/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Post surplus food
            </Link>
          </Button>
        }
      />

      <section aria-label="Key winter metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {mockImpactMetrics.map((metric, idx) => (
          <MetricTile
            key={metric.id}
            label={metric.label}
            value={metric.value}
            deltaLabel={metric.deltaLabel}
            deltaDirection={metric.deltaDirection}
            context={metric.context}
            icon={METRIC_ICONS[idx % METRIC_ICONS.length]}
          />
        ))}
      </section>

      <section aria-label="Active surplus queue" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Active winter surplus queue
            </h2>
            <p className="text-sm text-muted-foreground">
              Sample mock batches shared across modules during hackathon development.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/donor">
              View donor module
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <DonorListingTable listings={mockFoodListings} />
      </section>

      <section aria-label="Workspace modules" className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Starter module workspaces
          </h2>
          <p className="text-sm text-muted-foreground">
            Each route is wired to reusable components and centralized mock data for parallel team work.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {MODULE_LINKS.map((mod) => {
            const Icon = mod.icon;
            return (
              <Card key={mod.to} interactive>
                <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-tint text-forest">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <CardTitle>{mod.title}</CardTitle>
                      <CardDescription>{mod.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button asChild variant="secondary" size="sm">
                    <Link to={mod.to}>
                      Open module
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </>
  );
}
