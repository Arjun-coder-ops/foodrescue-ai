# Team Collaboration Workflow (4 Developers)

This guide defines how all four teammates collaborate through **GitHub** and **Google Antigravity IDE**.

## 1. Initial Setup (All Teammates)

1. Clone the shared repository:
   ```bash
   git clone https://github.com/Arjun-coder-ops/foodrescue-ai.git
   cd foodrescue-ai
   ```
2. Open the repository root (`foodrescue-ai/`) in **Google Antigravity IDE**.
3. Read [AGENTS.md](../AGENTS.md) and [docs/design-system.md](design-system.md) before writing code.
4. Install frontend dependencies inside `frontend/`:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## 2. Planned Branches & Module Ownership

| Teammate | Planned Branch | Primary Scope |
| --- | --- | --- |
| Integration & Landing Owner | `feature/landing-page` | Landing page sections, shared shell, global routing, `index.css` |
| Donor Module Owner | `feature/donor-dashboard` | `frontend/src/pages/donor/`, `frontend/src/components/donor/` |
| NGO Module Owner | `feature/ngo-dashboard` | `frontend/src/pages/ngo/`, `frontend/src/components/ngo/` |
| Volunteer & Pickup Owner | `feature/volunteer-dashboard` | `frontend/src/pages/volunteer/`, `frontend/src/pages/pickup/`, `frontend/src/components/pickup/` |

## 3. Daily Feature Branch Workflow

1. Sync `main` before starting new work:
   ```bash
   git checkout main
   git pull origin main
   ```
2. Create or switch to your feature branch:
   ```bash
   git checkout -b feature/<your-module>
   ```
3. Implement your assigned module using components from `frontend/src/components/ui/` and shared types from `frontend/src/types/`.
4. Run all checks inside `frontend/` before committing:
   ```bash
   npm run typecheck
   npm run lint
   npm run build
   ```
5. Inspect `git status` and `git diff`, then commit and push:
   ```bash
   git add <intended-files>
   git commit -m "feat(donor): implement surplus food intake form"
   git push -u origin feature/<your-module>
   ```
6. Open a Pull Request into `main` on GitHub using `.github/pull_request_template.md`.
7. **Wait for at least one teammate review before merging.** Never push unfinished work directly to `main`.

## 4. Avoiding Merge Conflicts in Shared Files

- **Integration owner lock:** Only the integration owner modifies `frontend/src/app/router.tsx`, `frontend/src/app/layouts/AppLayout.tsx`, and `frontend/src/index.css` without prior team coordination.
- **Shared contracts:** Coordinate in team chat before changing interfaces in `frontend/src/types/` or datasets in `frontend/src/data/`.
- **Do not edit `frontend/src/components/ui/`** for page-specific styling; compose wrappers inside your own module folder instead.
- **Never commit:** `node_modules/`, `dist/`, `.env`, API keys, personal credentials, or temporary screenshots.
