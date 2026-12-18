# FoodRescue AI Development Roadmap

## Phase 1 — Foundation & Landing Page (Current)
- Monorepo layout (`frontend/`, `backend/`, `infrastructure/`, `docs/`, `.github/`)
- Design system (`#174D38`, `#246B4A`, `#F7F5EF`, `#202720`, `#E5EDE5`, `Newsreader` + `Geist Variable`)
- 10-section editorial landing page (`/`), working placeholder routes, and reusable module starters

## Phase 2 — Role Dashboards (Next)
- **Donor Dashboard (`feature/donor-dashboard`):** AI-assisted surplus listing intake, expiry countdowns, donor-side pickup OTP display.
- **NGO Dashboard (`feature/ngo-dashboard`):** AI-matched surplus feed, dietary/capacity filters, offer acceptance, NGO-side delivery OTP confirmation.
- **Volunteer Dashboard (`feature/volunteer-dashboard`):** Open route claims, pickup/delivery checklist, dual-OTP input verification.
- **Impact & Admin (`feature/impact-admin`):** Recharts time-series analytics, NGO verification queue, audit log review.

## Phase 3 — Backend & AI Integration (Deferred)
- API endpoints in `backend/` for listings, AI food extraction, NGO ranking, volunteer dispatch, and OTP verification.
- Deployment pipelines and environment configuration in `infrastructure/`.
