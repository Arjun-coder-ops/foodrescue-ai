# FoodRescue AI Development Roadmap

## Current — Frontend and identity foundation
- Responsive public landing and photo-led role workspaces using the FoodRescue design system.
- AWS Cognito sign-in, temporary-password completion, password recovery, profile name updates, password changes, and group-based workspace routing are wired through Amplify Auth.
- Self-registration, public admin entry, seeded operational data, and analytics have been removed.
- Listing and event forms create temporary records in the current browser session only. Cognito must be configured privately before sign-in can be exercised against a real user pool.

## Next — AWS records service (service choice pending)
- Select the AWS database and API approach before implementing shared listings or cross-role workflows.
- Add server-side Cognito JWT validation and role authorization.
- Persist donor profiles, food listings, NGO records, matches, route assignments, and audit history.
- Implement server-verified pickup and delivery OTP checkpoints and photo storage.

## Later — Matching, AI, and impact
- Add food structuring, dietary and capacity checks, and distance-aware matching.
- Define operational food-safety and verification rules before surfacing matching or impact claims.
- Add impact reporting only when records are persisted and metrics can be computed from verified events.
