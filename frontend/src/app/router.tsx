import { Suspense, lazy, type ReactNode } from "react";
import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "@/app/layouts/AppLayout";
import {
  RedirectIfAuthenticated,
  RequireAuth,
  RequireRole,
  RequireVerifiedNgo,
} from "@/components/auth/RouteGuards";
import { Skeleton } from "@/components/ui/skeleton";
import { LandingPage } from "@/pages/LandingPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

const SignInPage = lazy(() =>
  import("@/pages/auth/SignInPage").then((m) => ({ default: m.SignInPage }))
);
const GetStartedPage = lazy(() =>
  import("@/pages/auth/GetStartedPage").then((m) => ({
    default: m.GetStartedPage,
  }))
);
const OverviewPage = lazy(() =>
  import("@/pages/OverviewPage").then((m) => ({ default: m.OverviewPage }))
);
const DonorDashboardPage = lazy(() =>
  import("@/pages/donor/DonorDashboardPage").then((m) => ({
    default: m.DonorDashboardPage,
  }))
);
const NewListingPage = lazy(() =>
  import("@/pages/donor/NewListingPage").then((m) => ({
    default: m.NewListingPage,
  }))
);
const ListingDetailPage = lazy(() =>
  import("@/pages/donor/ListingDetailPage").then((m) => ({
    default: m.ListingDetailPage,
  }))
);
const NgoMarketplacePage = lazy(() =>
  import("@/pages/ngo/NgoMarketplacePage").then((m) => ({
    default: m.NgoMarketplacePage,
  }))
);
const OfferDetailPage = lazy(() =>
  import("@/pages/ngo/OfferDetailPage").then((m) => ({
    default: m.OfferDetailPage,
  }))
);
const PickupDispatchPage = lazy(() =>
  import("@/pages/pickup/PickupDispatchPage").then((m) => ({
    default: m.PickupDispatchPage,
  }))
);
const VolunteerPortalPage = lazy(() =>
  import("@/pages/volunteer/VolunteerPortalPage").then((m) => ({
    default: m.VolunteerPortalPage,
  }))
);
const ImpactAnalyticsPage = lazy(() =>
  import("@/pages/impact/ImpactAnalyticsPage").then((m) => ({
    default: m.ImpactAnalyticsPage,
  }))
);
const AdminDashboardPage = lazy(() =>
  import("@/pages/admin/AdminDashboardPage").then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const AdminNgosPage = lazy(() =>
  import("@/pages/admin/AdminNgosPage").then((m) => ({
    default: m.AdminNgosPage,
  }))
);
const AdminListingsPage = lazy(() =>
  import("@/pages/admin/AdminListingsPage").then((m) => ({
    default: m.AdminListingsPage,
  }))
);

function RouteFallback() {
  return (
    <div className="space-y-4 py-6">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

function withSuspense(node: ReactNode) {
  return <Suspense fallback={<RouteFallback />}>{node}</Suspense>;
}

export const router = createBrowserRouter([
  { path: "/", element: <LandingPage /> },
  {
    path: "/auth/sign-in",
    element: (
      <RedirectIfAuthenticated>
        {withSuspense(<SignInPage />)}
      </RedirectIfAuthenticated>
    ),
  },
  {
    path: "/get-started",
    element: (
      <RedirectIfAuthenticated>
        {withSuspense(<GetStartedPage />)}
      </RedirectIfAuthenticated>
    ),
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: "/overview", element: withSuspense(<OverviewPage />) },
          { path: "/impact", element: withSuspense(<ImpactAnalyticsPage />) },
          {
            element: <RequireRole allowedRoles={["donor"]} />,
            children: [
              { path: "/donor", element: withSuspense(<DonorDashboardPage />) },
              { path: "/donor/new", element: withSuspense(<NewListingPage />) },
              {
                path: "/donor/listings/:id",
                element: withSuspense(<ListingDetailPage />),
              },
            ],
          },
          {
            element: <RequireRole allowedRoles={["ngo"]} />,
            children: [
              { path: "/ngo", element: withSuspense(<NgoMarketplacePage />) },
              {
                element: <RequireVerifiedNgo />,
                children: [
                  {
                    path: "/ngo/offers/:id",
                    element: withSuspense(<OfferDetailPage />),
                  },
                ],
              },
            ],
          },
          {
            element: (
              <RequireRole
                allowedRoles={["donor", "ngo", "volunteer", "admin"]}
              />
            ),
            children: [
              {
                element: <RequireVerifiedNgo />,
                children: [
                  {
                    path: "/pickups",
                    element: withSuspense(<PickupDispatchPage />),
                  },
                ],
              },
            ],
          },
          {
            element: <RequireRole allowedRoles={["volunteer"]} />,
            children: [
              {
                path: "/volunteer",
                element: withSuspense(<VolunteerPortalPage />),
              },
            ],
          },
          {
            element: <RequireRole allowedRoles={["admin"]} />,
            children: [
              { path: "/admin", element: withSuspense(<AdminDashboardPage />) },
              {
                path: "/admin/ngos",
                element: withSuspense(<AdminNgosPage />),
              },
              {
                path: "/admin/listings",
                element: withSuspense(<AdminListingsPage />),
              },
            ],
          },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
