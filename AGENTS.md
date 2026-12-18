# AGENTS.md — FoodRescue AI

Read [docs/architecture.md](docs/architecture.md), [docs/design-system.md](docs/design-system.md), [docs/collaboration.md](docs/collaboration.md), and [docs/development-roadmap.md](docs/development-roadmap.md) before modifying code.

## 1. Project Purpose

**FoodRescue AI — Intelligent Winter Food Rescue** connects restaurants, hotels, caterers, and event organizers with verified NGOs, community kitchens, and local volunteers to rescue surplus food before it expires.

Core 10-step workflow:
1. Donor lists surplus food with safe-use deadline.
2. AI extracts and structures food information.
3. Platform identifies and ranks eligible NGOs by distance, capacity, and food compatibility.
4. NGO accepts the rescue offer.
5. Volunteer is assigned to the rescue.
6. Donor verifies food pickup via donor-side OTP.
7. Volunteer transports the food under thermal requirements.
8. NGO verifies delivery via a second NGO-side OTP.
9. Rescue is marked completed.
10. Impact metrics update.

## 2. Technology Stack

- **Frontend (`frontend/`):** React 19, Vite, TypeScript, Tailwind CSS 4 (`@tailwindcss/vite`), shadcn/ui (`@base-ui/react`), React Router, Lucide React, Framer Motion, Recharts (dashboard phase).
- **Backend (`backend/`) & Infrastructure (`infrastructure/`):** Reserved for subsequent phases. Do not install AWS SDKs or implement backend services during frontend-only phases.

## 3. Repository Structure

```text
foodrescue-ai/
├── frontend/               # Single Vite + React 19 + TypeScript application
│   ├── src/
│   │   ├── app/            # Router (router.tsx) & AppLayout shell
│   │   ├── assets/         # Bundled local photography
│   │   ├── components/     # ui/ (shadcn), landing/, common/, donor/, ngo/, pickup/, impact/
│   │   ├── data/           # Centralized demo datasets
│   │   ├── hooks/          # Custom React hooks
│   │   ├── lib/ & utils/   # cn() utility and domain formatters
│   │   ├── pages/          # Route page components
│   │   └── types/          # Shared TypeScript interfaces
│   └── package.json
├── backend/                # Reserved for API & AI matching services
├── infrastructure/         # Reserved for deployment & IaC
├── docs/                   # design-system.md, architecture.md, collaboration.md, development-roadmap.md
├── .github/                # PR templates and CI helpers
├── AGENTS.md
└── README.md
```

Do not create a second frontend folder.

## 4. Coding Conventions & Component Organization

- Keep route pages thin (`frontend/src/pages/`); extract reusable sections into `frontend/src/components/<module>/`.
- Shared cross-module UI belongs in `frontend/src/components/common/`.
- Base UI primitives live exclusively in `frontend/src/components/ui/`. Do not modify `ui/` files for one-off page tweaks—wrap or pass `className`.
- **Use existing components:** Always compose `Button`, `Card`, `Badge`, `Table`, `Sheet`, `Sidebar`, `Progress`, `Avatar`, `Input`, `Select`, and `Dialog` from `@/components/ui/*` rather than raw `<button>`, `<table>`, `<input>`, `<select>`, or `<textarea>`.
- **No unnecessary dependencies:** Do not add npm packages without team consensus when existing stack libraries (`lucide-react`, `framer-motion`, `recharts`, `@base-ui/react`, `shadcn/ui`) already cover the requirement.

## 5. TypeScript Rules

- Strict TypeScript (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`) is enforced via `npm run typecheck`.
- Define shared domain models in `frontend/src/types/` and import with `import type { ... }`.
- Avoid `any`; model union states explicitly (`ListingStatus`, `OfferStatus`, `PickupStatus`, `UserRole`).

## 6. Styling Rules

- Preserve the FoodRescue AI palette in `frontend/src/index.css`:
  - Forest Green `#174D38`, Emerald `#246B4A`, Warm Ivory `#F7F5EF`, Charcoal `#202720`, Muted Sage `#E5EDE5`, Amber `#B45309` (urgency), Critical Red `#B91C1C` (expired/critical).
- Use `Newsreader` (`font-display`) for editorial serif headings and `Geist Variable` / `Inter` (`font-sans`) for UI and body text.
- Avoid purple AI gradients, excessive glassmorphism, overly rounded cards, fake testimonials, or unlabeled mock stats.
- Always mark illustrative metrics explicitly as demo data.

## 7. Git Workflow & Testing Requirements

- Never push directly to `main`. Work on scoped feature branches (e.g., `feature/landing-page`, `feature/donor-dashboard`, `feature/ngo-dashboard`, `feature/volunteer-dashboard`).
- Before opening a PR, run inside `frontend/`:
  - `npm run typecheck`
  - `npm run lint`
  - `npm run build`
- Inspect responsive behavior across desktop (1440px), tablet (1024px / 768px), and mobile (390px).

## 8. Security Requirements

- Never commit `.env`, `.env.*`, API keys, tokens, or personal credentials.
- Never trust client-side state as authentication or verification; OTP checkpoints in frontend mocks must be clearly marked as UI prototypes until backend validation exists.

<!-- better-design:start -->
Read frontend/src/.better-design/index.md before choosing a component. Compose installed components/ui/* primitives: use Sidebar for the app shell, Table for records instead of repeated div rows, and the installed stepper for dependent flows. Never hand-roll a <button>/<input>/<dialog> or fake a ⌘K palette / menu / notification bell. Preserve the installed font loader and resolve every --font-* token. Use only frontend/src/index.css design tokens. See frontend/src/.better-design/rules.md.
<!-- better-design:end -->
