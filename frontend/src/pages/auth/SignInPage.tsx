import { Link } from "react-router-dom";
import { ArrowLeft, KeyRound, Leaf } from "lucide-react";
import { LinkButton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function SignInPage() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-ivory px-4 py-12 text-charcoal">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-charcoal">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest text-ivory">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold">FoodRescue AI</span>
          </Link>
          <LinkButton to="/" variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </LinkButton>
        </div>

        <Card>
          <CardHeader className="space-y-2">
            <Badge variant="secondary" className="w-fit">
              Auth placeholder route
            </Badge>
            <CardTitle className="font-display text-2xl font-medium">
              Sign in to FoodRescue AI
            </CardTitle>
            <CardDescription>
              Authentication is deferred until backend integration. Jump into the
              starter workspace using one of the role routes below.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <LinkButton to="/overview" className="w-full">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Enter Starter Workspace
            </LinkButton>
            <LinkButton to="/get-started" variant="outline" className="w-full">
              Choose a Role Instead
            </LinkButton>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
