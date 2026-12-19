import { useState, type ComponentType } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { signOut } from "aws-amplify/auth";
import { MotionConfig, motion } from "framer-motion";
import {
  Building2,
  HandHeart,
  Leaf,
  Menu,
  PackagePlus,
  Settings,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useAuth } from "@/app/auth/AuthProvider";
import { LinkButton } from "@/components/common";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

interface NavDestination {
  label: string;
  to: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
}

const ROLE_LABELS: Record<UserRole, string> = {
  donor: "Food donor",
  ngo: "Community kitchen",
  courier: "Volunteer",
  admin: "Administrator",
};

function primaryNav(role: UserRole): NavDestination[] {
  switch (role) {
    case "donor":
      return [
        { label: "Food batches", to: "/donor", icon: PackagePlus, end: true },
        { label: "Pickup dispatch", to: "/pickups", icon: Truck },
      ];
    case "ngo":
      return [
        { label: "Food matches", to: "/ngo", icon: Building2, end: true },
        { label: "Pickup dispatch", to: "/pickups", icon: Truck },
      ];
    case "courier":
      return [
        { label: "Volunteer routes", to: "/volunteer", icon: HandHeart, end: true },
        { label: "Pickup dispatch", to: "/pickups", icon: Truck },
      ];
    case "admin":
      return [{ label: "Partner review", to: "/admin", icon: ShieldCheck, end: true }];
  }
}

function BrandMark() {
  return (
    <NavLink
      to="/"
      className="flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <Leaf className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold tracking-tight text-foreground">
          FoodRescue
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          Winter rescue network
        </span>
      </span>
    </NavLink>
  );
}

function SidebarNavLinks({
  role,
  onNavigate,
}: {
  role: UserRole;
  onNavigate?: () => void;
}) {
  const links = primaryNav(role);
  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel className="px-3 pb-2">Workspace</SidebarGroupLabel>
        <nav aria-label="Primary workspace" className="flex flex-col gap-1">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-fast",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                    isActive
                      ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
          <NavLink
            to="/settings"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-fast",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                isActive
                  ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
              )
            }
          >
            <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Profile settings</span>
          </NavLink>
        </nav>
      </SidebarGroup>

      {role === "donor" ? (
        <>
          <Separator className="my-3" />
          <SidebarGroup>
            <SidebarGroupLabel className="px-3 pb-2">Quick action</SidebarGroupLabel>
            <LinkButton
              to="/donor/new"
              size="default"
              className="w-full justify-start rounded-lg"
              onClick={onNavigate}
            >
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              List surplus food
            </LinkButton>
          </SidebarGroup>
        </>
      ) : null}
    </>
  );
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const { user, refresh } = useAuth();

  if (!user?.role) return null;

  const handleSignOut = async () => {
    setSignOutError("");
    try {
      await signOut();
      await refresh();
      navigate("/auth/sign-in", { replace: true });
    } catch (error) {
      setSignOutError(
        error instanceof Error ? error.message : "Sign out could not be completed.",
      );
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-svh w-full bg-background text-foreground">
        <Sidebar className="sticky top-0 hidden h-svh w-[var(--layout-sidebar)] shrink-0 lg:flex">
          <SidebarHeader className="border-b-0 px-5 py-5">
            <BrandMark />
          </SidebarHeader>
          <SidebarContent className="px-3 py-5">
            <SidebarNavLinks role={user.role} />
          </SidebarContent>
          <SidebarFooter className="space-y-3 px-4 py-4">
            <div className="rounded-xl border border-border bg-background p-3">
              <p className="truncate text-sm font-medium text-foreground">
                {user.name || user.email}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {ROLE_LABELS[user.role]}
              </p>
              <Badge variant="secondary" className="mt-3">
                Local test records
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onClick={() => void handleSignOut()}
            >
              Sign out
            </Button>
          </SidebarFooter>
        </Sidebar>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-2 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <div className="lg:hidden">
                <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                  <SheetTrigger
                    render={
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Open workspace navigation"
                      />
                    }
                  >
                    <Menu className="h-4 w-4" aria-hidden="true" />
                  </SheetTrigger>
                  <SheetContent side="left" className="flex w-72 flex-col p-0">
                    <SheetHeader className="border-b border-border px-4 py-5">
                      <SheetTitle className="text-left">
                        <BrandMark />
                      </SheetTitle>
                    </SheetHeader>
                    <div className="flex-1 overflow-y-auto px-3 py-4">
                      <SidebarNavLinks
                        role={user.role}
                        onNavigate={() => setMobileOpen(false)}
                      />
                    </div>
                    <div className="border-t border-border px-4 py-4">
                      <p className="truncate text-sm font-medium">
                        {user.name || user.email}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {ROLE_LABELS[user.role]}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2 px-0"
                        onClick={() => void handleSignOut()}
                      >
                        Sign out
                      </Button>
                    </div>
                  </SheetContent>
                </Sheet>
              </div>
              <div className="hidden items-center gap-2 lg:flex">
                <span className="text-sm text-muted-foreground">
                  {ROLE_LABELS[user.role]} workspace
                </span>
              </div>
              <div className="min-w-0 lg:hidden">
                <BrandMark />
              </div>
            </div>
            <LinkButton to="/settings" variant="outline" size="sm">
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Profile settings</span>
              <span className="sm:hidden">Settings</span>
            </LinkButton>
          </header>

          <main className="flex-1 px-4 py-5 sm:px-6 sm:py-7 lg:px-10 lg:py-8">
            <div className="mx-auto w-full max-w-7xl space-y-6">
              {signOutError ? (
                <Alert variant="destructive">
                  <AlertDescription>{signOutError}</AlertDescription>
                </Alert>
              ) : null}
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.19, 1, 0.22, 1] }}
                className="space-y-6"
              >
                <Outlet />
              </motion.div>
            </div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
