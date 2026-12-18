# FoodRescue AI — Intelligent Winter Food Rescue

A four-member hackathon monorepo connecting restaurants, hotels, caterers, and event organizers with verified NGOs, community kitchens, and local volunteers to rescue surplus food before it expires.

## Repository Structure

```text
foodrescue-ai/
├── frontend/               # React 19 + Vite + TypeScript + Tailwind CSS 4 + shadcn/ui
├── backend/                # Reserved for API & AI matching services (deferred)
├── infrastructure/         # Reserved for deployment & IaC (deferred)
├── docs/                   # Design system, architecture, collaboration & roadmap
├── .github/                # Pull request template
├── AGENTS.md               # Shared AI & developer engineering rules
└── README.md
```

## Quick Start

```bash
git clone https://github.com/Arjun-coder-ops/foodrescue-ai.git
cd foodrescue-ai/frontend
npm install
npm run dev
```

### Frontend Scripts (`frontend/`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run typecheck` | Run strict TypeScript checks (`tsc --noEmit`) |
| `npm run lint` | Run ESLint and design-system guardrails |
| `npm run build` | Type-check and build production bundle (`frontend/dist/`) |
| `npm run preview` | Preview the production build locally |

## Documentation

- [Agent & Engineering Rules](AGENTS.md)
- [Design System](docs/design-system.md)
- [Architecture](docs/architecture.md)
- [Team Collaboration Guide](docs/collaboration.md)
- [Development Roadmap](docs/development-roadmap.md)
