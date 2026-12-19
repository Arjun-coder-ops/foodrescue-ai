import { createBrowserRouter } from "react-router-dom";
import { RequireAuth, RequireRole } from "@/app/auth/RouteGuards";
import { AppLayout } from "@/app/layouts/AppLayout";
import { LandingPage } from "@/pages/LandingPage";
import { DonorDashboardPage } from "@/pages/donor/DonorDashboardPage";
import { NewListingPage } from "@/pages/donor/NewListingPage";
import { NgoMarketplacePage } from "@/pages/ngo/NgoMarketplacePage";
import { PickupDispatchPage } from "@/pages/pickup/PickupDispatchPage";
import { VolunteerPortalPage } from "@/pages/volunteer/VolunteerPortalPage";
import { SignInPage } from "@/pages/auth/SignInPage";
import { GetStartedPage } from "@/pages/auth/GetStartedPage";
import { AdminReviewPage } from "@/pages/admin/AdminReviewPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { ProfileSettingsPage } from "@/pages/ProfileSettingsPage";

export const router = createBrowserRouter([
  { path: "/", element: <LandingPage /> },
  { path: "/auth/sign-in", element: <SignInPage /> },
  { path: "/auth/reset-password", element: <SignInPage resetPassword /> },
  { path: "/get-started", element: <GetStartedPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            path: "/donor",
            element: (
              <RequireRole roles={["donor"]}>
                <DonorDashboardPage />
              </RequireRole>
            ),
          },
          {
            path: "/donor/new",
            element: (
              <RequireRole roles={["donor"]}>
                <NewListingPage />
              </RequireRole>
            ),
          },
          {
            path: "/ngo",
            element: (
              <RequireRole roles={["ngo"]}>
                <NgoMarketplacePage />
              </RequireRole>
            ),
          },
          {
            path: "/pickups",
            element: (
              <RequireRole roles={["donor", "ngo", "courier"]}>
                <PickupDispatchPage />
              </RequireRole>
            ),
          },
          {
            path: "/volunteer",
            element: (
              <RequireRole roles={["courier"]}>
                <VolunteerPortalPage />
              </RequireRole>
            ),
          },
          {
            path: "/settings",
            element: <ProfileSettingsPage />,
          },
          {
            path: "/admin",
            element: (
              <RequireRole roles={["admin"]}>
                <AdminReviewPage />
              </RequireRole>
            ),
          },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
