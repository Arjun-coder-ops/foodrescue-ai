import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  HandHeart,
  Leaf,
  PackagePlus,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { LinkButton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

const ROLE_OPTIONS: {
  role: UserRole;
  title: string;
  description: string;
  destination: string;
  defaultOrg: string;
  icon: typeof PackagePlus;
}[] = [
  {
    role: "donor",
    title: "Food Donor",
    description: "Restaurants, hotels, wedding caterers, and hostel messes.",
    destination: "/donor/new",
    defaultOrg: "Royal Orchid Banquet Caterers",
    icon: PackagePlus,
  },
  {
    role: "ngo",
    title: "Verified NGO / Kitchen",
    description: "Review AI-matched offers, capacity fit, and accept rescues.",
    destination: "/ngo",
    defaultOrg: "Akshay Patra Community Kitchen",
    icon: Building2,
  },
  {
    role: "courier",
    title: "Volunteer Courier",
    description: "Claim nearby rescue routes and verify dual-OTP handoffs.",
    destination: "/volunteer",
    defaultOrg: "Vadodara Rapid Rescue Volunteers",
    icon: HandHeart,
  },
  {
    role: "admin",
    title: "Operations Admin",
    description: "Verify NGOs, monitor escalations, and audit rescue logs.",
    destination: "/admin",
    defaultOrg: "FoodRescue Operations",
    icon: Shield,
  },
];

const VADODARA_DISTRICTS = [
  "Alkapuri",
  "Fatehgunj",
  "Sayajigunj",
  "Raopura",
  "Manjalpur",
];

export function GetStartedPage() {
  const navigate = useNavigate();
  const { signInAsRole } = useFoodRescueStore();
  const [selectedRole, setSelectedRole] = useState<UserRole>("donor");
  const [name, setName] = useState("Vikram Desai");
  const [organizationName, setOrganizationName] = useState(
    "Royal Orchid Banquet Caterers"
  );
  const [district, setDistrict] = useState("Alkapuri");
  const [error, setError] = useState<string | null>(null);

  const selectedOption =
    ROLE_OPTIONS.find((opt) => opt.role === selectedRole) ?? ROLE_OPTIONS[0];

  const handleSelectRole = (opt: (typeof ROLE_OPTIONS)[number]) => {
    setSelectedRole(opt.role);
    setOrganizationName(opt.defaultOrg);
    setError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !organizationName.trim()) {
      setError("Enter both your name and organization/fleet label.");
      return;
    }
    signInAsRole(selectedRole, { name, organizationName, district });
    toast.success(`Registered demo profile as ${selectedOption.title}`);
    navigate(selectedOption.destination);
  };

  return (
    <div className="min-h-svh bg-ivory px-4 py-12 text-charcoal sm:px-6">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-charcoal">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest text-ivory">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-semibold">
              FoodRescue AI
            </span>
          </Link>
          <LinkButton to="/" variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </LinkButton>
        </div>

        <div className="space-y-2">
          <Badge variant="secondary">Demo role registration prototype</Badge>
          <h1 className="font-display text-3xl font-medium tracking-tight text-charcoal sm:text-4xl">
            Choose your FoodRescue AI role
          </h1>
          <p className="text-base text-muted-foreground">
            Select a role and enter demo profile details to test the end-to-end
            food rescue workflow.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = selectedRole === opt.role;
            return (
              <Card
                key={opt.role}
                className={cn(
                  "flex flex-col justify-between",
                  active && "border-forest bg-sage-tint/35 [box-shadow:var(--shadow-m)]"
                )}
              >
                <CardHeader className="gap-3 pb-3">
                  <span
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-lg",
                      active ? "bg-forest text-ivory" : "bg-sage-tint text-forest"
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <CardTitle className="text-base">{opt.title}</CardTitle>
                    <CardDescription className="text-xs leading-relaxed">
                      {opt.description}
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    onClick={() => handleSelectRole(opt)}
                    className="w-full"
                  >
                    {active ? "Selected" : "Select role"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Complete {selectedOption.title} onboarding (Demo)
            </CardTitle>
            <CardDescription>
              Saved locally for this browser session only. No credentials or
              server records are created.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="reg-name">Contact name</Label>
                <Input
                  id="reg-name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-org">Organization or fleet</Label>
                <Input
                  id="reg-org"
                  value={organizationName}
                  onChange={(e) => {
                    setOrganizationName(e.target.value);
                    setError(null);
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Primary district</Label>
                <Select
                  value={district}
                  onValueChange={(val) => {
                    if (val) setDistrict(val);
                  }}
                >
                  <SelectTrigger aria-label="Select district">
                    <span>{district}</span>
                  </SelectTrigger>
                  <SelectContent>
                    {VADODARA_DISTRICTS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {error ? (
                <p
                  className="text-xs font-medium text-destructive sm:col-span-3"
                  role="alert"
                >
                  {error}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 sm:col-span-3">
                <LinkButton to="/auth/sign-in" variant="ghost" size="sm">
                  Already registered? Sign in
                </LinkButton>
                <Button type="submit">
                  <span>Continue as {selectedOption.title}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
