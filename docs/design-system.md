# FoodRescue AI Design System

FoodRescue AI uses a calm, editorial sustainability design language built on Tailwind CSS 4 (`@theme inline`) and installed `shadcn/ui` primitives in `frontend/src/components/ui/`.

## Color System (`frontend/src/index.css`)

| Role | Token | Hex | Usage |
| --- | --- | --- | --- |
| Primary / Forest Green | `--primary` / `--forest` | `#174D38` | Primary CTAs, brand mark, deep closing band |
| Emerald | `--emerald` / `--success` | `#246B4A` | Verified status cues, delivery confirmation, progress |
| Warm Ivory | `--background` / `--ivory` | `#F7F5EF` | Editorial canvas and light text on dark forest surfaces |
| Charcoal | `--foreground` / `--charcoal` | `#202720` | Primary headings and high-contrast body text |
| Muted Sage | `--secondary` / `--sage-tint` | `#E5EDE5` | Subtle surfaces, icon containers, active nav fills |
| White | `--card` | `#FFFFFF` | Elevated cards and section bands with hairline borders |
| Amber (Urgency) | `--warning` | `#B45309` | Time-sensitive expiry cues and pending alerts |
| Critical Red | `--destructive` | `#B91C1C` | Expired or critical food safety alerts |

## Typography

- **Display Headings:** `Newsreader` (`font-display`) loaded via Google Fonts in `frontend/src/index.css` for editorial headlines and section anchors.
- **UI & Body:** `Geist Variable` (`@fontsource-variable/geist`) with `Inter` / system fallback (`font-sans`) and `tabular-nums` for metrics, deadlines, and OTP codes.

## Visual & Accessibility Guardrails

- **Hierarchy & Spacing:** Generous whitespace, 1px hairline borders (`--border: #DDD8CC`), restrained overhead shadows (`--shadow-s`, `--shadow-m`), crisp `0.75rem` radii.
- **Authenticity:** Real food rescue photography (`frontend/src/assets/hero-food-rescue.jpg`, `winter-handoff.jpg`). Never use purple AI gradients, fake testimonials, or unsupported impact figures.
- **Accessibility:** WCAG AA text contrast, visible keyboard focus rings (`ring-ring`), semantic HTML landmarks (`header`, `nav`, `main`, `section`, `footer`), and `MotionConfig reducedMotion="user"`.
