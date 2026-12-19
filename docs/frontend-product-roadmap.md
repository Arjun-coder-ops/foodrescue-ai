# FoodRescue AI — Frontend Product Status

## Current implementation

- The public landing page and role workspaces use the project photo assets and responsive layout system.
- Sign-in, temporary-password completion, password reset, profile name changes, and password changes use AWS Cognito through Amplify Auth.
- Account access is invitation-only. Cognito user-pool groups (`donor`, `ngo`, `courier`, `admin`) assign the role; users cannot self-select or edit it.
- Admin tools have no public entry point and are visible only to an authenticated account in the `admin` group.
- Seeded listings, organizations, offers, pickups, and analytics views have been removed.
- Donors can create listings and private event notes for local UI testing. These in-memory records are account-scoped, cleared when the signed-in account changes, and do not persist or sync.

## Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Product introduction and partner roles |
| `/get-started` | Public | Invitation instructions; no self-registration |
| `/auth/sign-in` | Public | Cognito sign-in and first-password setup |
| `/auth/reset-password` | Public | Cognito password recovery |
| `/donor`, `/donor/new` | Donor group | Create and review local test listings |
| `/ngo` | NGO group | Empty shared-food workspace until records API exists |
| `/volunteer`, `/pickups` | Courier and relevant partner groups | Empty route workspaces until records API exists |
| `/settings` | Any assigned group | Update display name or password |
| `/admin` | Admin group only | Private placeholder; review service is not connected |

## Required before real rescue operations

1. Configure the Cognito user pool, browser app client, and role groups in AWS. Keep values in `frontend/.env.local`; never put AWS access keys in the browser app.
2. Select an AWS database and records API. This decision is still open.
3. Implement API-side JWT validation, role authorization, persistence, partner verification, route assignment, OTP verification, and photo storage.
4. Connect the empty NGO, volunteer, dispatch, and admin workspaces to the secured API.

Frontend route guards are navigation controls only. They do not replace server-side authorization.
