import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, KeyRound, Leaf, ShieldCheck } from "lucide-react";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import type { UserRole } from "@/types";

const ROLE_DESTINATION: Record<UserRole, string> = {
  donor: "/donor",
  ngo: "/ngo",
  courier: "/volunteer",
  admin: "/admin",
};

const ROLE_EMAILS: Record<UserRole, string> = {
  donor: "donor@royalorchid-demo.org",
  ngo: "coordinator@akshaypatra-demo.org",
  courier: "rohan.volunteer@foodrescue-demo.org",
  admin: "admin@foodrescue-demo.org",
};

export function SignInPage() {
  const navigate = useNavigate();
  const { signInAsRole } = useFoodRescueStore();
  const [role, setRole] = useState<UserRole>("donor");
  const [email, setEmail] = useState(ROLE_EMAILS.donor);
  const [error, setError] = useState<string | null>(null);

  const handleRoleChange = (next: string) => {
    const r = next as UserRole;
    setRole(r);
    setEmail(ROLE_EMAILS[r]);
    setError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid demo email address to continue.");
      return;
    }
    signInAsRole(role);
    toast.success(`Signed into ${role.toUpperCase()} demo workspace`);
    navigate(ROLE_DESTINATION[role]);
  };

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-ivory px-4 py-12 text-charcoal">
      <div className="w-full max-w-md space-y-6">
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

        <Card>
          <CardHeader className="space-y-2">
            <Badge variant="secondary" className="w-fit">
              Cognito UI prototype — no real auth stored
            </Badge>
            <CardTitle className="font-display text-2xl font-medium">
              Sign in to FoodRescue AI
            </CardTitle>
            <CardDescription>
              Select a role to launch its operational dashboard in this local
              hackathon demo.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Demo role</Label>
                <Tabs
                  value={role}
                  onValueChange={handleRoleChange}
                  className="w-full overflow-x-auto"
                >
                  <TabsList className="w-full" aria-label="Select demo role">
                    <TabsTrigger value="donor">Donor</TabsTrigger>
                    <TabsTrigger value="ngo">NGO</TabsTrigger>
                    <TabsTrigger value="courier">Volunteer</TabsTrigger>
                    <TabsTrigger value="admin">Admin</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="signin-email">Work email (demo)</Label>
                <Input
                  id="signin-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder="name@organization.org"
                />
              </div>

              {error ? (
                <p className="text-xs font-medium text-destructive" role="alert">
                  {error}
                </p>
              ) : null}

              <Button type="submit" className="w-full">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Enter {role === "courier" ? "Volunteer" : role.toUpperCase()} Workspace</span>
              </Button>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
                  <span>Amazon Cognito adapter boundary</span>
                </span>
                <Link to="/get-started" className="font-medium text-forest hover:underline">
                  Register new role
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
