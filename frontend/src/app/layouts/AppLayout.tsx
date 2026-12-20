import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  HandHeart,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Moon,
  PackagePlus,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sun,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { LinkButton } from "@/components/common";
import {
  NgoNotificationPopover,
  VolunteerNotificationPopover,
} from "@/components/common/NotificationCenterPopover";
import { useTheme } from "@/components/theme-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
import { useAuth } from "@/context/AuthContext";
import { useFoodRescueStore } from "@/context/DemoStoreContext";
import { cn } from "@/lib/utils";
import type { BackendUserRole } from "@/types/auth";

interface NavDestination {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  roles: readonly BackendUserRole[];
}

const PRIMARY_NAV: NavDestination[] = [
  {
    label: "Overview",
    to: "/overview",
    icon: LayoutDashboard,
    end: true,
    roles: ["donor", "ngo", "volunteer", "admin"],
  },
  {
    label: "Donor Surplus",
    to: "/donor",
    icon: PackagePlus,
    roles: ["donor"],
  },
  {
    label: "NGO Marketplace",
    to: "/ngo",
    icon: Building2,
    roles: ["ngo"],
  },
  {
    label: "Pickup Dispatch",
    to: "/pickups",
    icon: Truck,
    roles: ["donor", "ngo", "volunteer", "admin"],
  },
  {
    label: "Volunteer Portal",
    to: "/volunteer",
    icon: HandHeart,
    roles: ["volunteer"],
  },
  {
    label: "Impact Analytics",
    to: "/impact",
    icon: BarChart3,
    roles: ["donor", "ngo", "volunteer", "admin"],
  },
];

const ADMIN_NAV: NavDestination[] = [
  {
    label: "Admin Console",
    to: "/admin",
    icon: Shield,
    end: true,
    roles: ["admin"],
  },
  {
    label: "NGO Verification",
    to: "/admin/ngos",
    icon: ShieldCheck,
    roles: ["admin"],
  },
  {
    label: "Listing Audit",
    to: "/admin/listings",
    icon: ClipboardCheck,
    roles: ["admin"],
  },
];

const ROLE_LABELS: Record<BackendUserRole, string> = {
  donor: "Donor",
  ngo: "NGO",
  volunteer: "Volunteer",
  admin: "Admin",
};

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function BrandMark() {
  return (
    <NavLink
      to="/"
      className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground [box-shadow:var(--shadow-s)]">
        <Leaf className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <div className="truncate font-display text-base font-semibold tracking-tight text-foreground">
          FoodRescue AI
        </div>
        <div className="truncate text-xs text-muted-foreground">
          Demo Operations
        </div>
      </div>
    </NavLink>
  );
}

interface SidebarNavLinksProps {
  role: BackendUserRole;
  onNavigate?: () => void;
}

function SidebarNavLinks({ role, onNavigate }: SidebarNavLinksProps) {
  const visiblePrimary = PRIMARY_NAV.filter((item) => item.roles.includes(role));
  const visibleAdmin = ADMIN_NAV.filter((item) => item.roles.includes(role));

  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>Operations</SidebarGroupLabel>
        <nav aria-label="Primary modules" className="flex flex-col gap-1">
          {visiblePrimary.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors duration-fast",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                    isActive
                      ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground [box-shadow:var(--shadow-s)]"
                      : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </SidebarGroup>

      {visibleAdmin.length > 0 ? (
        <>
          <Separator className="my-2" />

          <SidebarGroup>
            <SidebarGroupLabel>Admin &amp; Governance</SidebarGroupLabel>
            <nav aria-label="Admin modules" className="flex flex-col gap-1">
              {visibleAdmin.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors duration-fast",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                        isActive
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground [box-shadow:var(--shadow-s)]"
                          : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </SidebarGroup>
        </>
      ) : null}

      {role === "donor" ? (
        <>
          <Separator className="my-2" />

          <SidebarGroup>
            <SidebarGroupLabel>Quick action</SidebarGroupLabel>
            <LinkButton
              to="/donor/new"
              className="w-full justify-start"
              onClick={onNavigate}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Start a Food Rescue</span>
            </LinkButton>
          </SidebarGroup>
        </>
      ) : null}
    </>
  );
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { offers, escalations, ngos, resetDemoData } = useFoodRescueStore();

  const currentRole: BackendUserRole = user?.role ?? "donor";
  const displayName = user?.fullName ?? "FoodRescue User";
  const displaySubline = user?.email ?? "Authenticated account";
  const initials = getInitials(displayName);

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  const pendingOffers = offers.filter((o) => o.status === "pending");
  const activeEscalations = Object.values(escalations).filter(
    (e) => e.status === "awaiting_ngo_response" || e.status === "escalated"
  );
  const pendingNgos = ngos.filter((n) => n.verificationStatus === "pending_review");
  const alertCount =
    pendingOffers.length + activeEscalations.length + pendingNgos.length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-svh w-full bg-background text-foreground">
        {/* Desktop Sidebar */}
        <Sidebar className="sticky top-0 hidden h-svh w-[var(--layout-sidebar)] shrink-0 lg:flex">
          <SidebarHeader className="justify-between py-4">
            <BrandMark />
          </SidebarHeader>

          <SidebarContent className="px-3 py-3">
            <SidebarNavLinks role={currentRole} />
          </SidebarContent>

          <SidebarFooter className="flex flex-col gap-3 py-3">
            <div className="flex w-full items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-sage-tint text-xs font-semibold text-forest">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">
                    {displayName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {displaySubline}
                  </p>
                </div>
              </div>
              <Badge variant="secondary" className="shrink-0 text-[11px]">
                {ROLE_LABELS[currentRole]}
              </Badge>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Unified Workspace Header */}
          <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-10">
            <div className="flex items-center gap-2.5">
              <div className="lg:hidden">
                <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                  <SheetTrigger
                    render={
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Open navigation menu"
                      />
                    }
                  >
                    <Menu className="h-4 w-4" aria-hidden="true" />
                  </SheetTrigger>
                  <SheetContent side="left" className="flex w-72 flex-col p-0">
                    <SheetHeader className="border-b border-border px-4 py-4">
                      <SheetTitle className="text-left">
                        <BrandMark />
                      </SheetTitle>
                    </SheetHeader>
                    <div className="flex-1 overflow-y-auto px-3 py-3">
                      <SidebarNavLinks
                        role={currentRole}
                        onNavigate={() => setMobileOpen(false)}
                      />
                    </div>
                    <div className="border-t border-border px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="bg-sage-tint text-xs font-semibold text-forest">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-foreground">
                            {displayName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {ROLE_LABELS[currentRole]} workspace
                          </p>
                        </div>
                      </div>
                    </div>
                  </SheetContent>
                </Sheet>
              </div>

              <div className="hidden items-center gap-2 sm:flex">
                <Badge variant="outline">Cognito Authenticated</Badge>
                <Badge variant="secondary">Role: {ROLE_LABELS[currentRole]}</Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {user?.role === "ngo" && user.ngoVerificationStatus !== "verified" ? (
                <Badge variant="warning">
                  NGO Verification: {user.ngoVerificationStatus}
                </Badge>
              ) : null}

              {currentRole === "ngo" ? (
                <NgoNotificationPopover />
              ) : currentRole === "volunteer" ? (
                <VolunteerNotificationPopover />
              ) : (
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Active rescue alerts (${alertCount})`}
                      />
                    }
                  >
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{alertCount}</span>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-80 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground">
                        Simulated workflow activity
                      </span>
                      <Badge variant="secondary">{alertCount} active</Badge>
                    </div>
                    <div className="space-y-2 text-xs">
                      {activeEscalations.map((esc) => (
                        <Link
                          key={esc.listingId}
                          to={`/donor/listings/${esc.listingId}`}
                          className="block rounded-md border border-border bg-muted/40 p-2.5 hover:bg-accent/50"
                        >
                          <div className="font-medium text-foreground">
                            {esc.currentNgoName ?? "Escalation active"}
                          </div>
                          <div className="text-muted-foreground">
                            Listing {esc.listingId} awaiting response
                          </div>
                        </Link>
                      ))}
                      {pendingOffers.slice(0, 2).map((offer) => (
                        <Link
                          key={offer.id}
                          to={`/ngo/offers/${offer.id}`}
                          className="block rounded-md border border-border bg-muted/40 p-2.5 hover:bg-accent/50"
                        >
                          <div className="font-medium text-foreground">
                            Offer for {offer.ngoName}
                          </div>
                          <div className="text-muted-foreground">
                            {offer.listingTitle}
                          </div>
                        </Link>
                      ))}
                      {pendingNgos.map((ngo) => (
                        <Link
                          key={ngo.id}
                          to="/admin/ngos"
                          className="block rounded-md border border-border bg-muted/40 p-2.5 hover:bg-accent/50"
                        >
                          <div className="font-medium text-foreground">
                            NGO verification pending
                          </div>
                          <div className="text-muted-foreground">{ngo.name}</div>
                        </Link>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              )}

              {currentRole !== "ngo" &&
              currentRole !== "donor" &&
              currentRole !== "volunteer" ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    resetDemoData();
                    toast.success("Demo simulation state reset to baseline");
                  }}
                  aria-label="Reset demo data"
                  title="Reset demo data"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : null}

              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleTheme}
                aria-label={
                  isDark ? "Switch to light mode" : "Switch to dark mode"
                }
                title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              >
                {isDark ? (
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </Button>

              {currentRole === "donor" ? (
                <LinkButton
                  to="/donor/new"
                  size="sm"
                  className="hidden sm:inline-flex"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Post surplus</span>
                </LinkButton>
              ) : null}

              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await signOut();
                  toast.success("Signed out");
                  navigate("/auth/sign-in", { replace: true });
                }}
                aria-label="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.19, 1, 0.22, 1] }}
              className="mx-auto w-full max-w-6xl space-y-8"
            >
              {user?.role === "ngo" &&
              (user.ngoVerificationStatus === "pending" ||
                user.ngoVerificationStatus === "rejected") ? (
                <Alert
                  variant={
                    user.ngoVerificationStatus === "rejected"
                      ? "destructive"
                      : "default"
                  }
                >
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <AlertTitle>
                    {user.ngoVerificationStatus === "rejected"
                      ? "NGO verification rejected"
                      : "NGO verification pending admin review"}
                  </AlertTitle>
                  <AlertDescription>
                    {user.ngoVerificationStatus === "rejected"
                      ? "Your NGO verification request was not approved. Operational food rescue matching remains restricted until resubmitted and verified by an administrator."
                      : "Your NGO account is awaiting administrator verification. Food rescue offers and dispatch actions remain restricted until verified."}
                  </AlertDescription>
                </Alert>
              ) : null}
              <Outlet />
            </motion.div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
