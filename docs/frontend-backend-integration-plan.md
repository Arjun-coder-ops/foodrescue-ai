# Frontend–Backend Integration Compatibility Report & Plan (Module 11)

This document captures the Phase 1–2 inspection of the existing FoodRescue AI frontend (`frontend/`) and backend (`backend/`, Modules 1–10), identifies every schema, enum, workflow, and capability mismatch, and defines a phased integration plan for Phases 3–13.

> **Scope Note:** Phases 1–2 are inspection and planning only. No frontend or backend application code has been modified in creating this report.

---

## 1. Existing Frontend Pages & Components

### Route Inventory (`frontend/src/app/router.tsx`)

| Path | Page Component | Shell | Primary Role(s) |
|---|---|---|---|
| `/` | `LandingPage` | Standalone | Public |
| `/auth/sign-in` | `SignInPage` | Standalone | Public / Auth |
| `/get-started` | `GetStartedPage` | Standalone | Public / Onboarding |
| `/overview` | `OverviewPage` | `AppLayout` | Authenticated |
| `/donor` | `DonorDashboardPage` | `AppLayout` | Donor |
| `/donor/new` | `NewListingPage` | `AppLayout` | Donor |
| `/donor/listings/:id` | `ListingDetailPage` | `AppLayout` | Donor |
| `/ngo` | `NgoMarketplacePage` | `AppLayout` | NGO |
| `/ngo/offers/:id` | `OfferDetailPage` | `AppLayout` | NGO |
| `/pickups` | `PickupDispatchPage` | `AppLayout` | Operations / NGO / Donor |
| `/volunteer` | `VolunteerPortalPage` | `AppLayout` | Volunteer (`courier` in frontend) |
| `/impact` | `ImpactAnalyticsPage` | `AppLayout` | Authenticated / Platform |
| `/admin` | `AdminDashboardPage` | `AppLayout` | Admin |
| `/admin/ngos` | `AdminNgosPage` | `AppLayout` | Admin |
| `/admin/listings` | `AdminListingsPage` | `AppLayout` | Admin |
| `*` | `NotFoundPage` | `AppLayout` | Fallback |

### Component Modules (`frontend/src/components/`)

- **Shell (`app/layouts/AppLayout.tsx`):** `Sidebar` navigation, mobile `Sheet`, top header with demo role switcher (`Select`), simulated workflow alerts (`Bell` `Popover`), demo reset button, theme toggle, and quick action button.
- **Common (`common/`):** `PageHeader`, `MetricTile`, `StatusBadge`, `SafeWindowCountdown`, `MatchingBreakdownPanel`, `EscalationWorkflowPanel`, `LinkButton`, `ModulePlaceholderCard`.
- **Donor (`donor/`):** `DonorListingCard`, `DonorListingTable`, `PhotoUploadPanel`, `VoiceIntakePanel`.
- **NGO (`ngo/`):** `NgoOrganizationCard`, `RescueOfferCard`.
- **Pickup (`pickup/`):** `OtpVerificationConsole`, `PickupRouteCard`.
- **Impact (`impact/`):** `ImpactTrendChart`, `CategoryBreakdownCard`, `AlgorithmComparisonCard`.
- **UI Primitives (`ui/`):** Installed `shadcn/ui` (`@base-ui/react`) components including `Button`, `Card`, `Badge`, `Table`, `Input`, `InputOTP`, `Select`, `Sheet`, `Sidebar`, `Tabs`, `Popover`, `Textarea`, `Skeleton`.

---

## 2. Existing Frontend State Management & Demo Dependencies

All 14 workspace/auth pages and `AppLayout.tsx` depend on `useFoodRescueStore()` from `frontend/src/context/DemoStoreContext.tsx`:

1. **`localStorage` Persistence (`foodrescue-demo-store-v1`):** Stores `activeRole`, `activeUser`, `listings`, `ngos`, `offers`, `pickups`, `escalations`, `adminReviews`, and `completedImpactBonus`.
2. **Demo Role Switching (`signInAsRole`):** Instant client-side switching between `donor`, `ngo`, `courier`, and `admin` from `AppLayout`, `SignInPage`, and `GetStartedPage` without Cognito JWTs.
3. **Seeded Datasets (`frontend/src/data/` & `frontend/src/services/foodrescue-api.ts`):** `buildInitialDemoState()` seeds Vadodara banquet listings, NGOs, offers, pickups, and escalation logs; `mockWinterImpactSummary` seeds impact numbers.
4. **Simulated Voice & AI Extraction (`VoiceIntakePanel` + `simulateVoiceAndAiExtraction`):** Simulates transcription/extraction locally instead of uploading audio via `POST /api/v1/ai/audio/presigned-url` or calling `POST /api/v1/ai/extract-food-details`.
5. **Browser-Local Photo Previews (`PhotoUploadPanel` & `OtpVerificationConsole`):** Converts selected images into Base64 `FileReader` `data:` URLs rather than requesting S3 presigned `PUT` URLs and attaching verified `objectKey` values.
6. **Client-Side OTP Storage & Verification:** Listings carry plaintext `donorOtp`/`ngoOtp`; `OtpVerificationConsole` validates OTP codes against `pickup.deliveryProof.pickupOtpCode` / `deliveryOtpCode` in browser memory.
7. **Client-Side Matching & Manual Escalation (`frontend/src/lib/matching-engine.ts`):** Computes NGO rankings and steps through `advanceEscalation` in browser memory rather than reading backend `FoodOffer` state managed by Module 5 & the Module 6 worker.
8. **Simulated Analytics Counters:** `ImpactAnalyticsPage` and `OverviewPage` combine `mockWinterImpactSummary` with `completedImpactBonus`, fabricated CO₂ estimates (`totalKg * 2.5`), and `runDeterministicCitySimulation()`.

---

## 3. Available Backend Endpoints (`/api/v1`) & Response Envelopes

> **Important Envelope Difference:** Modules 2–7 return domain-keyed objects directly (e.g., `{ user }`, `{ listing }`, `{ offers, pagination }`, `{ rescue }`, `{ otp }`), whereas Modules 8–10 return `{ success: true, data, meta? }`. All backend errors use `{ error: { code, message, details? } }`. The centralized frontend API client must support both response formats.

| Domain | Endpoints | Auth & Role | Response Shape |
|---|---|---|---|
| **Health** | `GET /health` | Public | `{ status, database, timestamp }` |
| **Auth / User** | `GET /auth/me`, `GET /users/me`, `PATCH /users/me` | `requireAuth()` | `{ user }` |
| **Uploads** | `POST /uploads/presigned-url` (`donor`)<br>`POST /uploads/rescue-proof-presigned-url` (`volunteer`, `ngo`) | Authenticated + role | `{ uploadUrl, objectKey, expiresIn, method }` |
| **Listings** | `POST /listings`, `GET /listings/mine`, `GET /listings/:id`, `GET /listings/:id/images`, `PATCH /listings/:id`, `POST /listings/:id/cancel` | `donor` (owner) | `{ listing }` / `{ listings, pagination }` / `{ listingId, images }` |
| **NGOs** | `POST /ngos/profile`, `GET /ngos/profile/me`, `PATCH /ngos/profile/me`, `POST /ngos/profile/submit`<br>`GET /ngos/verified`, `GET /ngos/:id` | `ngo` (owner)<br>Any authenticated user | `{ ngo }` / `{ ngos, pagination }` |
| **Matching** | `POST /listings/:id/match`, `GET /listings/:id/offers`<br>`GET /ngos/offers`, `POST /ngos/offers/:offerId/accept`, `POST /ngos/offers/:offerId/reject` | `donor` (owner)<br>`ngo` (verified) | `{ listingId, radiusKm, matchedCount, offers, message }` / `{ offers }` / `{ offers, pagination }` / `{ offer, listing }` |
| **Rescues / OTP** | `POST /rescues` (`ngo`), `GET /rescues/ngo` (`ngo`), `GET /rescues/volunteer` (`volunteer`), `GET /rescues/donor` (`donor`), `GET /rescues/:id` (participant), `PATCH /rescues/:id/reassign` (`ngo`), `GET /rescues/:id/pickup-otp` (`donor`), `POST /rescues/:id/pickup-otp/regenerate` (`donor`), `GET /rescues/:id/delivery-otp` (`ngo`), `POST /rescues/:id/delivery-otp/regenerate` (`ngo`), `POST /rescues/:id/verify-pickup` (`volunteer`), `POST /rescues/:id/verify-delivery` (`ngo`), `POST /rescues/:id/pickup-proof` (`volunteer`), `POST /rescues/:id/delivery-proof` (`volunteer`/`ngo`), `GET /rescues/:id/proof-urls` (participant), `POST /rescues/:id/cancel` (`ngo`/`donor`) | Role + verified NGO / participant checks | `{ rescue }` / `{ rescues, pagination }` / `{ otp, expiresAt, regenerated? }` / `{ rescue, listing }` / `{ rescueId, pickupProof, deliveryProof }` |
| **AI (Module 8)** | `POST /ai/extract-food-details`, `POST /ai/audio/presigned-url`, `POST /ai/audio/transcriptions`, `GET /ai/audio/transcriptions/:jobId`, `GET /ai/extractions/:id` | `donor` + per-user rate limit | `{ success: true, data }` |
| **Analytics (Module 9)** | `GET /analytics/overview`, `GET /analytics/trends`<br>`GET /analytics/donor`, `GET /analytics/ngo`, `GET /analytics/volunteer`<br>`GET /admin/analytics/overview`, `GET /admin/analytics/trends` | Auth / `donor` / verified `ngo` / `volunteer` / `admin` | `{ success: true, data, meta? }` |
| **Admin NGOs** | `GET /admin/ngos`, `GET /admin/ngos/:id`, `POST /admin/ngos/:id/approve`, `POST /admin/ngos/:id/reject` | `admin` | `{ ngos, pagination }` / `{ ngo }` |
| **Notifications** | `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/:notificationId/read`, `PATCH /notifications/read-all` | `requireAuth()` | `{ success: true, data, meta? }` |

---

## 4. Frontend-to-Backend Field Mapping

### A. User Profile

| Frontend (`User`) | Backend (`UserProfile`) | Mapping / Notes |
|---|---|---|
| `id` | `id` | MongoDB `ObjectId` string |
| `name` | `fullName` | Editable via `PATCH /users/me` |
| `email` | `email` | Synced from Cognito (`string \| null`) |
| `phone` | `phoneNumber` | Optional, editable via `PATCH /users/me` (`string \| null`) |
| `role` | `role` | `"courier"` → `"volunteer"` |
| `verified` | `ngoVerificationStatus === "verified"` (NGOs) or `accountStatus === "active"` | Backend tracks `accountStatus` & `ngoVerificationStatus` separately |
| `organizationId`, `organizationName`, `district`, `venueType`, `avatarInitials` | Not on `UserProfile` | `organizationName`/`district` live on `PublicNgoProfile` for NGOs; derive `avatarInitials` client-side from `fullName` |

### B. Food Listing

| Frontend (`FoodListing`) | Backend (`FoodListing` / `CreateListingInput`) | Mapping / Notes |
|---|---|---|
| `title` | `foodName` | Required, 2–120 chars |
| `description` | `description` | Optional, max 1000 chars (`nullable`). Rich UI details (`storage`, `packagingSummary`, `targetTempCelsius`, `allergens`, `pickupInstructions`) have no dedicated backend columns and can either be appended to `description` or dropped from API requests |
| `quantityKg` & `estimatedMeals` | `quantity` + `quantityUnit` | Backend stores a **single** numeric `quantity` (`> 0`) paired with `quantityUnit` (`plates \| kg \| packets \| litres`). Note: NGO capacity matching in Module 5 strictly requires `quantityUnit === "plates"` |
| `dietaryPreference` / `dietaryTags` | `foodType` | Mapped enum (`vegetarian \| non_vegetarian \| vegan \| unknown`) |
| `category` | `category` | Mapped enum (see Section 5) |
| `preparedAt` | `preparedAt` | ISO-8601 UTC date string |
| `expiresAt` / `safeWindowHours` | `safeUntil` | Frontend form must compute/accept explicit ISO `safeUntil > preparedAt` in the future |
| `pickupAddress` + `district` | `pickupAddress` + `location` | Backend requires `pickupAddress` (5–300 chars) and GeoJSON `location: { type: "Point", coordinates: [longitude, latitude] }`. Backend `FoodListing` does **not** store `district` |
| `imageUrl` | `images` / `imageObjectKeys` | Create/Update sends `imageObjectKeys: string[]` (up to 5 keys from S3 presigned `PUT`); view fetches presigned `GET` URLs via `GET /listings/:id/images` |
| `donorOtp` / `ngoOtp` | Not stored on `FoodListing` | Removed from listing; OTP retrieval/verification uses `/rescues/:id/*-otp` endpoints |
| `donorName`, `donorVenueType`, `pickupWindowStart`, `pickupWindowEnd`, `aiUrgencyScore`, `flaggedReason` | Not present on backend `FoodListing` | Remove fake client fields or fetch donor org separately if needed |

### C. NGO Organization

| Frontend (`NgoOrganization`) | Backend (`PublicNgoProfile` / `AdminNgoReviewProfile`) | Mapping / Notes |
|---|---|---|
| `name` | `organizationName` | 2–150 chars |
| `coordinatorName` / `coordinatorPhone` | `contactPerson` / `contactPhone` | Plus optional `contactEmail`, `registrationNumber`, `description` |
| `address`, `district` | `addressLine`, `city`, `district`, `state`, `postalCode`, `location` | Backend requires `city`, `state`, 6-digit Indian `postalCode`, and GeoJSON `location: [lng, lat]` |
| `dailyMealCapacity` | `maxMealCapacity` | Positive integer |
| `acceptsNonVeg` / `acceptedCategories` | `acceptedFoodTypes` + `isCurrentlyAccepting` | Array of `"vegetarian" \| "non_vegetarian" \| "vegan"` (not `FoodCategory[]`) |
| `reviewNote` | `verificationNotes` | Admin-only (`AdminNgoReviewProfile`); **never exposed** to non-admin users |
| `type`, `currentDemandMeals`, `coldStorageAvailable`, `hotHoldingAvailable`, `submittedDocuments`, `acceptanceRatePercent` | Not present in backend `Ngo` model | Remove mock placeholders (`submittedDocuments`, etc.) |

### D. Offers & Rescues (Matching + Pickups)

| Frontend (`RescueOffer` / `Pickup`) | Backend (`FoodOffer` / `PublicFoodRescue`) | Mapping / Notes |
|---|---|---|
| `offer.aiMatchScore`, `offer.matchFactors` | `offer.matchScore`, `offer.matchReasons` | `matchReasons.breakdown` holds `{ proximityScore, capacityScore, safeWindowScore, availabilityScore }` |
| `offer.requestedMeals`, `offer.proposedPickupTime`, `offer.notes` | `listing.quantity` + `listing.quantityUnit`, `offer.offeredAt`, `offer.expiresAt` | On `NgoOfferView`, listing snapshot (`foodName`, `quantity`, `quantityUnit`, `foodType`, `preparedAt`, `safeUntil`, `pickupAddress`) is nested under `offer.listing` |
| `Pickup.courierName`, `Pickup.courierPhone`, `Pickup.vehicleLabel`, `Pickup.recordedTempCelsius`, `Pickup.checkpoints` | `PublicFoodRescue` (`volunteerId`, `ngoUserId`, `donorId`, `status`, `pickupOtpStatus`, `deliveryOtpStatus`, `pickupProof`, `deliveryProof`, `auditTrail`) | Backend stores actor ObjectIds, OTP summaries (never plaintext OTP hashes), S3 proof metadata (`GET /rescues/:id/proof-urls`), and append-only `auditTrail`. Cold-chain telemetry/vehicle labels do not exist in backend |

### E. AI Extraction & Impact Analytics

- **AI (`VoiceExtractionPreview` vs `PublicAiExtractionResponse`):** Backend returns `{ extractedData: { foodName, description, category, quantity, quantityUnit, foodType, preparedAt, safeUntil, pickupAddress, latitude, longitude, confidence, warnings, missingFields }, confirmationRequired: true, safetyNotice }`. Nullable fields stay `null` until edited & confirmed by the donor.
- **Analytics (`WinterImpactSummary` vs Module 9):** Backend reports `totalCompletedRescues` (only `delivered` rescues) and `quantityRescuedByUnit: { plates, kg, packets, litres }` separately—never combined weights/meals, and zero CO₂/simulated comparison numbers.

---

## 5. Enum & Status Mapping

| Concept | Frontend Values | Backend Values | Action Required |
|---|---|---|---|
| **User Role** | `donor \| ngo \| courier \| admin` | `donor \| ngo \| volunteer \| admin` | Migrate `"courier"` → `"volunteer"` across frontend types, auth routing, and role labels |
| **Listing Status** | `available \| matched \| pickup_scheduled \| rescued \| expired` | `available \| reserved \| collected \| cancelled \| expired` | Update frontend `ListingStatus` and `StatusBadge` to backend enum; derive "has active offer" from `offers` if needed |
| **Offer Status** | `recommended \| pending \| accepted \| declined \| expired` | `queued \| pending \| accepted \| rejected \| expired \| cancelled` | Map `declined` → `rejected`; support `queued` (donor visibility only) and `cancelled`; never show `queued` as active incoming offer to NGOs |
| **NGO Verification** | `verified \| pending_review \| suspended` | `pending \| verified \| rejected` | Update frontend `VerificationStatus` and `StatusBadge` to `pending \| verified \| rejected` |
| **Rescue / Pickup Status** | `scheduled \| driver_assigned \| en_route_donor \| loaded \| in_transit_ngo \| delivered \| issue_reported` | `assigned \| in_transit \| delivered \| cancelled` | Replace 7-step `PickupStatus` with backend 4-state `RescueStatus` |
| **Food Category** | `prepared_hot_meals \| bakery_pastry \| fresh_produce \| dairy_chilled \| packaged_pantry` | `cooked_meal \| rice \| bread \| snacks \| fruits \| vegetables \| other` | Align `FoodCategory` options and `FOOD_CATEGORY_LABELS` to backend `FOOD_CATEGORIES` |
| **Dietary / Food Type** | `dietaryPreference: veg \| non_veg \| mixed` + `dietaryTags` | `foodType: vegetarian \| non_vegetarian \| vegan \| unknown` | Update donor intake and NGO accepted types to `vegetarian \| non_vegetarian \| vegan \| unknown` (map `"mixed"` to `"unknown"` or require explicit selection) |

---

## 6. Authentication Flow Requirements

1. **Cognito User Pools Token Flow:**
   - Backend uses `aws-jwt-verify` (`CognitoJwtVerifier.create({ userPoolId, clientId, tokenUse: "access" })`), requiring the **Cognito Access Token** (not ID token) in `Authorization: Bearer <accessToken>`.
   - Frontend can integrate `amazon-cognito-identity-js` (SRP `USER_SRP_AUTH` login, registration, email verification, sign-out, session refresh via `CognitoUserPool.getCurrentUser()`) or OAuth2 Hosted UI (`authorization_code` + PKCE) without exposing any Cognito client secret (use an App Client configured **without** a client secret for browser SPA use).
2. **Backend Profile Sync (`GET /api/v1/auth/me`):**
   - Immediately after Cognito sign-in or session restoration, call `GET /api/v1/auth/me` with `Authorization: Bearer <accessToken>`.
   - Backend returns `{ user }` with `id`, `role`, `accountStatus`, and `ngoVerificationStatus`.
   - Frontend stores active session cleanly in memory / Cognito SDK storage (never passwords in `localStorage`), routes users based on `user.role`, and removes the `AppLayout` role-switching `Select` control.
3. **Unauthorized / Expired Sessions:**
   - On `401` (`AUTH_REQUIRED`, `AUTH_INVALID_TOKEN`, `AUTH_TOKEN_EXPIRED`), attempt Cognito session refresh once; if refresh fails, clear auth state and redirect to `/auth/sign-in`.
   - On `403` (`ACCOUNT_SUSPENDED`, `NGO_NOT_VERIFIED`, `FORBIDDEN`), display clear role/verification status guidance rather than crashing or bypassing controls.

---

## 7. Missing Backend Capabilities & Schema Gaps

Inspection confirmed the following **actual gaps** between existing frontend features and backend Modules 1–10. These must be tracked explicitly rather than faked with mock APIs:

1. **Role Self-Selection / Onboarding Role Assignment (`GetStartedPage`):**
   - `GET /api/v1/auth/me` creates all new Cognito users with `role: "donor"`, and `PATCH /api/v1/users/me` forbids changing `role`.
   - There is no self-service onboarding endpoint or admin user-role management endpoint (`PATCH /api/v1/admin/users/:id/role`) yet. Cognito sign-up creates Donors; NGO/Volunteer/Admin accounts currently require backend/DB provisioning or a future admin role-management endpoint.
2. **Volunteer Lookup for NGO Rescue Assignment (`POST /api/v1/rescues`):**
   - The frontend currently lets a volunteer "claim" any rescue (`claimPickup`), whereas the backend requires an **authenticated verified NGO** to assign a specific active volunteer (`POST /api/v1/rescues` with `{ offerId, volunteerId }`).
   - There is currently **no** backend endpoint (e.g., `GET /api/v1/ngos/volunteers` or `GET /api/v1/users/volunteers`) for an NGO to list/search available active volunteers and obtain a `volunteerId`. Without it, NGO UI can only accept manual volunteer User ID input or requires adding a safe verified-NGO volunteer lookup endpoint later.
3. **Volunteer Rescue Details Enrichment (`GET /rescues/volunteer`, `GET /rescues/:id`):**
   - `PublicFoodRescue` contains IDs (`listingId`, `ngoId`, `donorId`) and `auditTrail` / OTP statuses, without embedded `foodName`, `quantity`, `quantityUnit`, `pickupAddress`, or GeoJSON `location`.
   - `GET /api/v1/listings/:id` is currently donor-only (`requireRole("donor")`), so a volunteer cannot fetch pickup coordinates/address or food name for an assigned rescue from `GET /listings/:id`.
4. **Admin Listing & Rescue Monitoring (`AdminListingsPage` & `AdminDashboardPage`):**
   - Backend `/api/v1/admin/*` provides NGO verification (`/admin/ngos/*`) and aggregate analytics (`/admin/analytics/*`).
   - There are **no** backend endpoints for `AdminListingsPage` (`GET /api/v1/admin/listings`, `PATCH /api/v1/admin/listings/:id/flag`, `GET /api/v1/admin/rescues`, or platform escalation inspection). In Phase 8, `AdminListingsPage` and escalation inspection must either render clearly scoped honest gap notices or await small additive read-only admin endpoints.
5. **Client Delivery OTP Verification vs NGO Delivery OTP Verification:**
   - Frontend `OtpVerificationConsole` runs both Pickup OTP and Delivery OTP verification inside `VolunteerPortalPage`.
   - Backend strictly enforces role separation:
     - **Donor** retrieves Pickup OTP (`GET /rescues/:id/pickup-otp`); **Volunteer** verifies Pickup OTP (`POST /rescues/:id/verify-pickup`).
     - **Receiving NGO** retrieves (`GET /rescues/:id/delivery-otp`) **and** verifies Delivery OTP (`POST /rescues/:id/verify-delivery`); **Volunteer** cannot verify delivery (`403 FORBIDDEN`), while **Volunteer or NGO** can upload delivery proof (`POST /rescues/:id/delivery-proof`).
   - Additionally, `GET /*-otp` direct retrieval endpoints are disabled in `NODE_ENV=production` (`403`), pending future SMS/notification channel integration.
6. **Admin Analytics `city`/`district` Limitation:**
   - As documented in Module 9, `FoodListing` lacks structured `city`/`district` fields, so admin geographic filters apply to the receiving `Ngo` (`ngos.city` / `ngos.district`).
7. **Leaflet Map Dependency Missing:**
   - `leaflet` and `react-leaflet` are not yet installed in `frontend/package.json`; coordinates come from GeoJSON `[longitude, latitude]` on `FoodListing.location` and `PublicNgoProfile.location`.

---

## 8. Required Environment Variables

### Frontend (`frontend/.env.example` — public values only, never secrets)

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_API_TIMEOUT_MS=15000
VITE_AWS_REGION=ap-south-1
VITE_COGNITO_USER_POOL_ID=
VITE_COGNITO_CLIENT_ID=
VITE_NOTIFICATION_POLL_INTERVAL_MS=30000
```

> Never put `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, Cognito client secrets, `MONGODB_URI`, or `OTP_HMAC_SECRET` in `frontend/.env*`.

### Backend (`backend/.env.example` — already configured, ensure `FRONTEND_URL` matches Vite / Amplify origin)

- `PORT`, `NODE_ENV`, `FRONTEND_URL` (e.g., `http://localhost:5173`), `MONGODB_URI`
- `AWS_REGION`, `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`
- `S3_BUCKET_NAME` (with S3 CORS allowing `PUT` from `FRONTEND_URL`)
- `ESCALATION_POLL_INTERVAL_MS`, `OTP_HMAC_SECRET`, `OTP_EXPIRY_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_REGENERATION_COOLDOWN_SECONDS`
- `BEDROCK_*`, `TRANSCRIBE_*`, `AI_RATE_LIMIT_*`

---

## 9. Integration Risks & Dependencies

1. **Dual Backend Envelope Shapes:** Calling Modules 2–7 and Modules 8–10 without normalizing `{ data }` vs `{ listing | ngo | rescue | offers }` causes silent `undefined` UI bugs. Must centralize response typed wrappers per module.
2. **Backend Capabilities Needed Before Full E2E UI Parity:** If NGOs must assign volunteers via UI picker, Volunteers must see pickup addresses/maps for assigned rescues, and Admins must audit listings on `AdminListingsPage`, small targeted backend endpoints (without altering existing business rules) should be confirmed or documented as explicit Phase 8/7 gaps.
3. **Production OTP Retrieval Block:** Because `GET /rescues/:id/pickup-otp` and `delivery-otp` intentionally return `403` when `NODE_ENV=production`, UI should handle both `200` (local/staging dev display) and `403` cleanly.
4. **S3 Bucket CORS Dependency:** Direct browser `PUT` uploads to presigned S3 URLs fail in the browser if the S3 bucket lacks CORS rules for `FRONTEND_URL` (`PUT`, `Content-Type`, `Content-Length`).
5. **GeoJSON vs Leaflet Axis Order:** Backend `Point.coordinates` is `[longitude, latitude]`, whereas Leaflet expects `[latitude, longitude]`. A dedicated `geoJsonToLatLng()` helper must wrap all map markers.
6. **External AWS Dependencies:** Live Cognito login, S3 uploads, Transcribe, and Bedrock require configured AWS resources; all frontend tests must mock the HTTP layer (`fetch` / API client) cleanly without live AWS calls.

---

## 10. Phased Implementation Plan (Phases 3–13)

1. **Phase A — Environment, Types & Centralized API Client (Phases 3, 4, 12):**
   - Create `frontend/.env.example` and typed `frontend/src/config/env.ts`.
   - Align `frontend/src/types/*`, formatters, and `StatusBadge` enums with backend Modules 2–10 (`volunteer`, `ListingStatus`, `OfferStatus`, `RescueStatus`, `NgoProfileVerificationStatus`, `FoodCategory`, `FoodType`).
   - Build centralized `frontend/src/services/api-client.ts` (timeout, `Authorization: Bearer`, `401/403/404/409/500` error mapping) and modular service wrappers (`auth`, `listings`, `uploads`, `ngos`, `matching`, `rescues`, `ai`, `analytics`, `notifications`, `admin`).
2. **Phase B — Cognito Authentication & Role-Guarded Workspace (Phases 3, 4):**
   - Install `amazon-cognito-identity-js` (or standard Cognito SPA SDK) and create `AuthContext` (`session`, `user`, `signIn`, `signUp`, `confirmSignUp`, `signOut`, `refreshSession`) backed by `GET /api/v1/auth/me` and `PATCH /users/me`.
   - Replace demo role-switcher controls in `AppLayout`, `SignInPage`, and `GetStartedPage`; add route guards for `donor`, `ngo`, `volunteer`, and `admin`.
3. **Phase C — Donor Workflow & AI/S3 Intake (Phase 5):**
   - Connect `NewListingPage` (`PhotoUploadPanel` via S3 `PUT` presigned URL, `VoiceIntakePanel` via S3 audio upload + `/ai/audio/transcriptions` polling + `/ai/extract-food-details` with mandatory donor confirmation, geo-coordinate picker, and `POST /listings`).
   - Connect `DonorDashboardPage` (`GET /listings/mine`, `GET /rescues/donor`) and `ListingDetailPage` (`GET /listings/:id`, `GET /listings/:id/images`, `PATCH`/`POST cancel`, `POST /listings/:id/match`, `GET /listings/:id/offers`, and donor pickup OTP display/regenerate).
4. **Phase D — NGO Workflow & Marketplace (Phase 6):**
   - Connect NGO onboarding/profile management (`POST /ngos/profile`, `GET/PATCH /ngos/profile/me`, `POST /ngos/profile/submit`) and verification status banners (`pending` / `rejected` / `verified`).
   - Connect `NgoMarketplacePage` & `OfferDetailPage` (`GET /ngos/offers`, `POST accept/reject`, `GET /ngos/verified`, `POST /rescues` volunteer assignment, `GET /rescues/ngo`, NGO delivery OTP retrieval & `verify-delivery`).
5. **Phase E — Volunteer Workflow & OTP Consoles (Phase 7):**
   - Connect `VolunteerPortalPage` to `GET /rescues/volunteer`, `GET /rescues/:id`, `POST /rescues/:id/verify-pickup`, S3 rescue proof upload (`POST /uploads/rescue-proof-presigned-url` -> `PUT` -> `POST /rescues/:id/pickup-proof` / `delivery-proof`), and `GET /rescues/:id/proof-urls` (removing volunteer-side OTP generation and volunteer-side delivery verification).
6. **Phase F — Admin, Notifications & Analytics (Phases 8, 9):**
   - Connect `AdminNgosPage` (`GET /admin/ngos`, `POST /admin/ngos/:id/approve`, `POST /admin/ngos/:id/reject`), `AdminDashboardPage` (`/admin/analytics/overview`, `/admin/analytics/trends`), and update `AdminListingsPage` cleanly around backend capabilities.
   - Replace `AppLayout` alert popover with `GET /api/v1/notifications`, `/unread-count`, `PATCH /:id/read`, `PATCH /read-all` with bounded polling.
   - Connect `ImpactAnalyticsPage` and role dashboards to `/api/v1/analytics/*` (separate quantity units, honest empty/loading/error states).
7. **Phase G — Maps, Hardening & Automated Testing (Phases 10, 11, 13):**
   - Install `leaflet` + `react-leaflet` (`@types/leaflet`), add GeoJSON `[lng, lat]` → `[lat, lng]` coordinate helpers, and render OpenStreetMap views on listing/NGO/rescue cards where coordinates exist.
   - Add frontend test suite covering all 15 Phase 13 test areas and run full backend + frontend verification suites.

---

**Ready for review.** Implementation (Phase 3 onward) is paused pending your approval of this integration plan and confirmation on how you would like the documented backend gaps (Section 7 items #1–4) handled.
