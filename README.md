# FoodRescue AI — Intelligent Winter Food Rescue

A four-member hackathon monorepo connecting restaurants, hotels, caterers, and event organizers with verified NGOs, community kitchens, and local volunteers to rescue surplus food before it expires.

## Repository Structure

```text
foodrescue-ai/
├── frontend/               # React 19 + Vite + TypeScript + Tailwind CSS 4 + shadcn/ui
├── backend/                # Reserved for the AWS records API & AI matching services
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

### Cognito setup

The frontend uses AWS Cognito through Amplify Auth. Create `frontend/.env.local` from
[`frontend/.env.example`](frontend/.env.example) and enter the public user-pool and
app-client IDs. Use a Cognito browser app client with no client secret. Do not put
AWS access keys in frontend configuration.

Accounts are invitation-only and receive their role through the Cognito `donor`,
`ngo`, `courier`, or `admin` group. The records API/database is not selected yet;
food listings remain temporary browser-session test data.

### Frontend Scripts (`frontend/`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run typecheck` | Run strict TypeScript checks (`tsc --noEmit`) |
| `npm run lint` | Run ESLint and design-system guardrails |
| `npm test` | Run focused frontend unit tests |
| `npm run build` | Type-check and build production bundle (`frontend/dist/`) |
| `npm run preview` | Preview the production build locally |

## Documentation

- [Agent & Engineering Rules](AGENTS.md)
- [Design System](docs/design-system.md)
- [Architecture](docs/architecture.md)
- [Team Collaboration Guide](docs/collaboration.md)
- [Development Roadmap](docs/development-roadmap.md)
