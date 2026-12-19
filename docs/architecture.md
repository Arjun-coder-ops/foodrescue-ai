# FoodRescue AI Architecture

## Monorepo Layout

- `frontend/`: Single Vite + React 19 + TypeScript + Tailwind CSS 4 application. AWS Cognito handles browser sign-in; user-created rescue records remain local until a records API is selected.
- `backend/`: Reserved for the future AWS records API, AI food-structuring, NGO matching, and OTP verification services.
- `infrastructure/`: Reserved for deployment and IaC templates.
- `docs/`: Architecture, design system, collaboration rules, and roadmap.
- `.github/`: Pull request checklist template.

## Frontend Module Structure (`frontend/src/`)

- `app/router.tsx`: Public landing, sign-in, password recovery, and invite guidance; Cognito-protected donor, NGO, volunteer, dispatch, settings, and admin routes.
- `app/auth/`: Amplify Cognito configuration, session profile, Cognito-group role mapping, and route guards.
- `app/layouts/AppLayout.tsx`: Role-specific navigation in the responsive desktop `Sidebar` and mobile `Sheet`.
- `app/local-rescue-context.tsx`: Empty, account-scoped in-memory listings and event notes for local UI testing. This is not shared or persisted.
- `components/ui/`: Installed `shadcn/ui` Base UI primitives (`Button`, `Card`, `Badge`, `Table`, `Sheet`, `Sidebar`, `Progress`, `Avatar`).
- `components/landing/`: Modular 10-section landing page components.
- `components/common/`: Cross-module helpers (`PageHeader`, `MetricTile`, `StatusBadge`, `ModulePlaceholderCard`).
- `components/{donor,ngo,pickup}/`: Reusable domain components for rescue workflows.
- `types/`: Shared TypeScript interfaces (`User`, `FoodListing`, `NgoOrganization`, `RescueOffer`, `Pickup`, `ImpactMetric`).
- `hooks/` & `lib/` (`utils/`): Shared React hooks (`useScrolled`) and formatting utilities.

## Identity and Data Boundaries

- Cognito user-pool groups (`donor`, `ngo`, `courier`, `admin`) supply the role claim. The browser has no public signup or role-selection mechanism; account and group provisioning is an operator task.
- Frontend route guards improve navigation only. Any future AWS API must validate Cognito JWTs and authorize roles server-side.
- No AWS database or records API has been selected. New listings and event notices are temporary in-browser test records; they do not sync across accounts or devices.
- Impact analytics, seeded records, and public admin links are not part of the current application.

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
