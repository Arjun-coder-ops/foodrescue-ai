import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "@/app/layouts/AppLayout";
import { LandingPage } from "@/pages/LandingPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { DonorDashboardPage } from "@/pages/donor/DonorDashboardPage";
import { ListingDetailPage } from "@/pages/donor/ListingDetailPage";
import { NewListingPage } from "@/pages/donor/NewListingPage";
import { NgoMarketplacePage } from "@/pages/ngo/NgoMarketplacePage";
import { OfferDetailPage } from "@/pages/ngo/OfferDetailPage";
import { PickupDispatchPage } from "@/pages/pickup/PickupDispatchPage";
import { VolunteerPortalPage } from "@/pages/volunteer/VolunteerPortalPage";
import { ImpactAnalyticsPage } from "@/pages/impact/ImpactAnalyticsPage";
import { AdminDashboardPage } from "@/pages/admin/AdminDashboardPage";
import { AdminNgosPage } from "@/pages/admin/AdminNgosPage";
import { AdminListingsPage } from "@/pages/admin/AdminListingsPage";
import { SignInPage } from "@/pages/auth/SignInPage";
import { GetStartedPage } from "@/pages/auth/GetStartedPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

export const router = createBrowserRouter([
  { path: "/", element: <LandingPage /> },
  { path: "/auth/sign-in", element: <SignInPage /> },
  { path: "/get-started", element: <GetStartedPage /> },
  {
    element: <AppLayout />,
    children: [
      { path: "/overview", element: <OverviewPage /> },
      { path: "/donor", element: <DonorDashboardPage /> },
      { path: "/donor/new", element: <NewListingPage /> },
      { path: "/donor/listings/:id", element: <ListingDetailPage /> },
      { path: "/ngo", element: <NgoMarketplacePage /> },
      { path: "/ngo/offers/:id", element: <OfferDetailPage /> },
      { path: "/pickups", element: <PickupDispatchPage /> },
      { path: "/volunteer", element: <VolunteerPortalPage /> },
      { path: "/impact", element: <ImpactAnalyticsPage /> },
      { path: "/admin", element: <AdminDashboardPage /> },
      { path: "/admin/ngos", element: <AdminNgosPage /> },
      { path: "/admin/listings", element: <AdminListingsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
