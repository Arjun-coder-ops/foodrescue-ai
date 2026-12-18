# FoodRescue AI Architecture

## Monorepo Layout

- `frontend/`: Single Vite + React 19 + TypeScript + Tailwind CSS 4 frontend application.
- `backend/`: Reserved for future API, AI food-structuring, NGO matching, and OTP verification services.
- `infrastructure/`: Reserved for deployment and IaC templates.
- `docs/`: Architecture, design system, collaboration rules, and roadmap.
- `.github/`: Pull request checklist template.

## Frontend Module Structure (`frontend/src/`)

- `app/router.tsx`: React Router route table:
  - `/` → `LandingPage` (public product introduction & role entry points)
  - `/overview` → `OverviewPage` (authenticated workspace starter shell)
  - `/donor`, `/donor/new` → Donor surplus modules (placeholder routes)
  - `/ngo` → NGO matching module (placeholder route)
  - `/pickups` → Pickup & cold-chain dispatch module (placeholder route)
  - `/volunteer` → Volunteer courier hub (placeholder route)
  - `/impact` → Impact analytics module (placeholder route)
  - `/auth/sign-in`, `/get-started` → Entry/role selection placeholders
- `app/layouts/AppLayout.tsx`: Responsive desktop `Sidebar` + mobile `Sheet` drawer for workspace routes.
- `components/ui/`: Installed `shadcn/ui` Base UI primitives (`Button`, `Card`, `Badge`, `Table`, `Sheet`, `Sidebar`, `Progress`, `Avatar`).
- `components/landing/`: Modular 10-section landing page components.
- `components/common/`: Cross-module helpers (`PageHeader`, `MetricTile`, `StatusBadge`, `ModulePlaceholderCard`).
- `components/{donor,ngo,pickup,impact}/`: Reusable domain components ready for Phase 2 dashboards.
- `types/`: Shared TypeScript interfaces (`User`, `FoodListing`, `NgoOrganization`, `RescueOffer`, `Pickup`, `ImpactMetric`).
- `data/`: Centralized illustrative mock datasets clearly marked as demo data.
- `hooks/` & `lib/` (`utils/`): Shared React hooks (`useScrolled`) and formatting utilities.

## 10-Step Core Rescue Workflow

1. Donor lists surplus food (`FoodListing`)
2. AI structures food items, category, and safe-use deadline
3. Platform ranks eligible verified NGOs (`NgoOrganization` + `RescueOffer`)
4. NGO accepts rescue offer
5. Volunteer is assigned (`Pickup`)
6. Donor verifies collection via donor-side OTP
7. Volunteer transports food under thermal spec
8. NGO verifies delivery via NGO-side OTP
9. Rescue completes
10. Impact metrics update (`WinterImpactSummary`)
