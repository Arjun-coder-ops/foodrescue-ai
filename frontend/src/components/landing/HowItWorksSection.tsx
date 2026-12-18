import { KeyRound, PackagePlus, Sparkles, Truck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WORKFLOW_STEPS = [
  {
    step: "Step 01",
    title: "List surplus food",
    description:
      "Restaurants, hotels, caterers, and event hosts log meal volume, dietary tags, storage temperature, and pickup deadline.",
    icon: PackagePlus,
  },
  {
    step: "Step 02",
    title: "AI matches a suitable NGO",
    description:
      "Matching ranks nearby verified shelters and community kitchens by capacity, cold or hot storage, and food safety fit.",
    icon: Sparkles,
  },
  {
    step: "Step 03",
    title: "Volunteer collects and delivers",
    description:
      "Once an NGO accepts, an available courier or local volunteer is dispatched with clear thermal handling instructions.",
    icon: Truck,
  },
  {
    step: "Step 04",
    title: "OTP verifies both handovers",
    description:
      "Donor-side pickup OTP and NGO-side delivery OTP confirm chain-of-custody before updating impact metrics.",
    icon: KeyRound,
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
    >
      <div className="max-w-2xl space-y-2">
        <h2 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
          How FoodRescue AI works
        </h2>
        <p className="text-base text-muted-foreground">
          A verified four-step coordination loop built to move surplus meals
          before they expire.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {WORKFLOW_STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.step} className="flex flex-col">
              <CardHeader className="gap-3 pb-2">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-tint text-forest">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-medium text-muted-foreground">
                    {item.step}
                  </span>
                </div>
                <CardTitle className="text-base">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
