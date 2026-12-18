import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import {
  BarChart3,
  Building2,
  HandHeart,
  LayoutDashboard,
  Leaf,
  Menu,
  Moon,
  PackagePlus,
  Plus,
  Snowflake,
  Sun,
  Truck,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { useTheme } from "@/components/theme-provider";
import { defaultActiveUser } from "@/data";
import { cn } from "@/lib/utils";

interface NavDestination {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const PRIMARY_NAV: NavDestination[] = [
  { label: "Overview", to: "/overview", icon: LayoutDashboard, end: true },
  { label: "Donor Surplus", to: "/donor", icon: PackagePlus, end: true },
  { label: "NGO Matching", to: "/ngo", icon: Building2 },
  { label: "Pickup Dispatch", to: "/pickups", icon: Truck },
  { label: "Volunteers", to: "/volunteer", icon: HandHeart },
  { label: "Impact Analytics", to: "/impact", icon: BarChart3 },
];

function BrandMark() {
  return (
    <NavLink to="/" className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground [box-shadow:var(--shadow-s)]">
        <Leaf className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold tracking-tight text-foreground">
          FoodRescue AI
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Snowflake className="h-3 w-3 text-emerald" aria-hidden="true" />
          <span className="truncate">Winter Operations</span>
        </div>
      </div>
    </NavLink>
  );
}

interface SidebarNavLinksProps {
  onNavigate?: () => void;
}

function SidebarNavLinks({ onNavigate }: SidebarNavLinksProps) {
  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>Modules</SidebarGroupLabel>
        <nav aria-label="Primary modules" className="flex flex-col gap-1">
          {PRIMARY_NAV.map((item) => {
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
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium [box-shadow:var(--shadow-s)]"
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

      <Separator className="my-2" />

      <SidebarGroup>
        <SidebarGroupLabel>Quick actions</SidebarGroupLabel>
        <Button asChild className="w-full justify-start">
          <NavLink to="/donor/new" onClick={onNavigate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Post surplus food
          </NavLink>
        </Button>
      </SidebarGroup>
    </>
  );
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const location = useLocation();

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-svh w-full bg-background text-foreground">
        {/* Desktop Sidebar */}
        <Sidebar className="sticky top-0 hidden h-svh w-[var(--layout-sidebar)] shrink-0 lg:flex">
          <SidebarHeader className="justify-between py-4">
            <BrandMark />
          </SidebarHeader>

          <SidebarContent className="px-3 py-3">
            <SidebarNavLinks />
          </SidebarContent>

          <SidebarFooter className="flex items-center justify-between gap-2 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-sage-tint text-forest text-xs font-semibold">
                  {defaultActiveUser.avatarInitials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">
                  {defaultActiveUser.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {defaultActiveUser.organizationName}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </SidebarFooter>
        </Sidebar>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile / Tablet Top Header */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-card/90 px-4 py-3 backdrop-blur-md lg:hidden">
            <div className="flex items-center gap-2.5">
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
                    <SidebarNavLinks onNavigate={() => setMobileOpen(false)} />
                  </div>
                  <div className="flex items-center justify-between border-t border-border px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-sage-tint text-forest text-xs font-semibold">
                          {defaultActiveUser.avatarInitials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {defaultActiveUser.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {defaultActiveUser.organizationName}
                        </p>
                      </div>
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
              <BrandMark />
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleTheme}
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              >
                {isDark ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
              <Button asChild size="sm">
                <NavLink to="/donor/new">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Post surplus
                </NavLink>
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
              <Outlet />
            </motion.div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
