# FoodRescue AI — Backend

Production Express + TypeScript backend for **FoodRescue AI — Intelligent Winter Food Rescue**, backed by MongoDB Atlas, Mongoose, Amazon Cognito, and Amazon S3.

> **Current Phase:** Module 7 (Volunteer Assignment, Pickup OTP & Delivery Verification) — Built on Modules 1–6. Adds `FoodRescue` persistence (`food_rescues`), verified-NGO volunteer assignment/reassignment, cryptographically hashed dual-OTP verification (pickup + delivery), private S3 pickup/delivery proof images, and an append-only rescue audit trail. AI extraction, voice transcription, analytics, and frontend integration remain reserved for subsequent modules.

## Prerequisites

- **Node.js** >= 20 LTS (verified with Node v26)
- **npm** >= 10
- A **MongoDB Atlas** cluster (or local MongoDB URI)
- An **Amazon Cognito User Pool** and **App Client**
- A private **Amazon S3 bucket** (for Module 3 listing images)

## Installation

```bash
cd backend
npm install
```

## Environment Configuration

Copy `.env.example` to `.env` inside `backend/` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | HTTP port the Express server listens on (`1–65535`). |
| `NODE_ENV` | No | `development` | Runtime environment (`development`, `test`, `production`). |
| `FRONTEND_URL` | No | `http://localhost:5173` | Allowed CORS origin(s). Supports comma-separated URLs. |
| `MONGODB_URI` | Yes (for DB routes) | — | MongoDB Atlas connection string (`mongodb+srv://...`). Never commit real credentials. |
| `AWS_REGION` | Yes (for Cognito & S3) | — | AWS region hosting Cognito and S3 (e.g., `ap-south-1`). |
| `COGNITO_USER_POOL_ID` | Yes (for auth routes) | — | Cognito User Pool ID (e.g., `ap-south-1_AbCdEf123`). Must match `AWS_REGION`. |
| `COGNITO_CLIENT_ID` | Yes (for auth routes) | — | Cognito App Client ID (without client secret for SPA public clients). |
| `S3_BUCKET_NAME` | Yes (for S3 routes) | — | Private S3 bucket name for food listing images. |
| `ESCALATION_POLL_INTERVAL_MS` | No | `15000` | Escalation worker polling interval in milliseconds (`1000–300000`). |
| `OTP_HMAC_SECRET` | Yes (for rescue OTPs) | — | Server-side secret (`>= 32` chars) for HMAC-SHA256 OTP hashing & AES-256-GCM envelope. |
| `OTP_EXPIRY_MINUTES` | No | `10` | Pickup & delivery OTP expiration window in minutes (`1–60`). |
| `OTP_MAX_ATTEMPTS` | No | `5` | Maximum invalid OTP verification attempts before lock (`1–10`). |
| `OTP_REGENERATION_COOLDOWN_SECONDS` | No | `30` | Cooldown between OTP regenerations (`0–300` seconds). |

## Running Locally

```bash
npm run dev       # Development server with tsx watch
npm run typecheck # Strict TypeScript type checking
npm run build     # Compile TypeScript into backend/dist/
npm run start     # Start compiled server
npm test          # Run automated unit & endpoint tests
```

## API Endpoints (`/api/v1`)

### Health, Auth & Users (Modules 1–2)

- `GET /api/v1/health` — Returns service & MongoDB connectivity status (`200` healthy / `503` degraded).
- `GET /api/v1/auth/me` — Verifies Cognito access token and atomically syncs MongoDB user profile.
- `GET /api/v1/users/me` — Returns authenticated user profile.
- `PATCH /api/v1/users/me` — Updates permitted profile fields (`fullName`, `phoneNumber`).

### S3 Presigned Uploads & Food Listings (Module 3)

- `POST /api/v1/uploads/presigned-url` — Generates short-lived presigned S3 PUT URL for donor listing images (`image/jpeg`, `image/png`, `image/webp`, max `5 MB`).
- `POST /api/v1/listings` — Creates donor food listing after verifying S3 object ownership and existence.
- `GET /api/v1/listings/mine` — Paginated donor listings with optional `status` filter.
- `GET /api/v1/listings/:id` & `GET /api/v1/listings/:id/images` — Owner-only listing details and presigned `GET` image URLs.
- `PATCH /api/v1/listings/:id` & `POST /api/v1/listings/:id/cancel` — Donor listing editing and cancellation.

### NGO Management & Verification (Module 4)

> **Important:** Registering an NGO profile never grants verification. Every new NGO profile starts with `verificationStatus: "pending"` (and `User.ngoVerificationStatus: "pending"`). Only an authenticated `admin` can approve or reject an NGO.

#### 1. NGO Owner Endpoints (`requireAuth()` + `requireRole("ngo")`)

- **`POST /api/v1/ngos/profile`** — Register the authenticated NGO's organization profile (`201 Created`).
  - Derives `userId` strictly from `req.user.id` and rejects duplicate profiles (`409 NGO_PROFILE_ALREADY_EXISTS`).
  - Validates Indian 6-digit PIN code (`^[1-9][0-9]{5}$`), WGS84 GeoJSON `[longitude, latitude]`, `acceptedFoodTypes` (`vegetarian | non_vegetarian | vegan`), and positive integer `maxMealCapacity`.
  - Synchronizes `User.ngoVerificationStatus` to `"pending"`.

  Example request:
  ```json
  {
    "organizationName": "Seva Ashram Trust",
    "registrationNumber": "GJ/2020/80G/1142",
    "description": "Night shelter and warm meal distribution center.",
    "contactPerson": "Meera Deshmukh",
    "contactPhone": "+91 98250 11420",
    "contactEmail": "contact@sevaashram.org",
    "addressLine": "18 Palace Road",
    "city": "Vadodara",
    "district": "Raopura",
    "state": "Gujarat",
    "postalCode": "390001",
    "location": { "type": "Point", "coordinates": [73.2015, 22.3012] },
    "acceptedFoodTypes": ["vegetarian", "vegan"],
    "maxMealCapacity": 400,
    "operatingHours": { "open": "08:00", "close": "22:00" },
    "operatingDays": ["monday", "tuesday", "wednesday", "thursday", "friday"],
    "isCurrentlyAccepting": true
  }
  ```

- **`GET /api/v1/ngos/profile/me`** — Returns the authenticated NGO's public profile (`404 NGO_PROFILE_NOT_FOUND` if not registered; never exposes internal `verificationNotes` or `verifiedBy`).
- **`PATCH /api/v1/ngos/profile/me`** — Updates editable organization, address, location, and operational fields. Rejects `userId`, `verificationStatus`, `verificationNotes`, `verifiedAt`, `verifiedBy`, `rejectedAt`, `createdAt`, `updatedAt` (`400 VALIDATION_ERROR`).
  - **Critical Identity Change Policy:** If a **verified** NGO modifies `organizationName`, `registrationNumber`, `addressLine`, `city`, `district`, `state`, `postalCode`, or `location`, its status automatically resets to `"pending"`, `verifiedAt`/`verifiedBy` are cleared, and `User.ngoVerificationStatus` resets to `"pending"` for admin re-review. Non-critical updates (e.g., `maxMealCapacity`, `isCurrentlyAccepting`, `contactPhone`) keep `"verified"`.
- **`POST /api/v1/ngos/profile/submit`** — Submits or resubmits a `pending`/`rejected` NGO profile for verification, clearing previous `rejectedAt` and `verificationNotes` and syncing `User.ngoVerificationStatus` to `"pending"`. Rejects already-verified NGOs (`409 NGO_ALREADY_VERIFIED`).

#### 2. Verified NGO Directory (`requireAuth()` — Any Authenticated User)

- **`GET /api/v1/ngos/verified`** — Returns **verified** NGOs only (never pending/rejected, and never exposing `verificationNotes`, `verifiedBy`, `rejectedAt`, or `userId`).
  - Query parameters: `page` (default `1`), `limit` (1–50, default `20`), `city`, `district`, `foodType` (`vegetarian | non_vegetarian | vegan`), `isCurrentlyAccepting` (`true | false`), and proximity parameters `longitude`, `latitude`, `radiusKm` (max `200`, default `25` km when coordinates provided).
  - Proximity filtering executes via MongoDB `$geoNear` on the `2dsphere` `location` index and returns `distanceKm`.
- **`GET /api/v1/ngos/:id`** — Returns a single verified NGO (`404 NGO_NOT_FOUND` for missing, pending, or rejected NGOs).

#### 3. Admin Verification Endpoints (`requireAuth()` + `requireRole("admin")`)

- **`GET /api/v1/admin/ngos?status=pending&page=1&limit=20`** — Lists NGOs filtered by `status` (`pending | verified | rejected`, default `pending`), sorted newest first, including internal review metadata (`verificationNotes`, `verifiedBy`, `rejectedAt`, `userId`).
- **`GET /api/v1/admin/ngos/:id`** — Returns full NGO verification review details.
- **`POST /api/v1/admin/ngos/:id/approve`** — Atomically transitions a `pending` NGO to `verified`, sets `verifiedAt` and `verifiedBy` from `req.user.id`, clears rejection fields, synchronizes `User.ngoVerificationStatus` to `"verified"`, and returns the public NGO profile. Rejects incomplete profiles (`400`), self-approval (`403`), and already-verified or rejected profiles (`409`).
- **`POST /api/v1/admin/ngos/:id/reject`** — Validates `{ "reason": "..." }` (10–1000 chars), transitions `pending` or `verified` -> `rejected`, sets `rejectedAt` and internal `verificationNotes`, clears `verifiedAt`/`verifiedBy`, synchronizes `User.ngoVerificationStatus` to `"rejected"`, and returns the public NGO profile without exposing `verificationNotes`.

### Verification Lifecycle & User Sync Strategy

- **State transitions:**
  - Registration -> `pending` (`User.ngoVerificationStatus = "pending"`)
  - Admin Approve (`pending` -> `verified`) -> `User.ngoVerificationStatus = "verified"`
  - Verified NGO critical identity edit (`verified` -> `pending`) -> `User.ngoVerificationStatus = "pending"`
  - Admin Reject (`pending | verified` -> `rejected`) -> `User.ngoVerificationStatus = "rejected"`
  - NGO Resubmit (`rejected` -> `pending`) -> `User.ngoVerificationStatus = "pending"`
- **Synchronization:** `mongoNgoRepository` executes updates to `NgoModel` and `UserModel` inside a MongoDB `ClientSession` transaction (`session.withTransaction`). On standalone MongoDB instances where transactions are unsupported, it executes conditional atomic updates with compensating rollback if the `UserModel` sync fails.

## Frontend Compatibility Notes (`AdminNgosPage.tsx` & `ngo.ts`)

The existing frontend (`frontend/src/types/ngo.ts`, `frontend/src/data/ngos.ts`, `frontend/src/pages/admin/AdminNgosPage.tsx`, and `frontend/src/pages/ngo/NgoMarketplacePage.tsx`) was preserved unmodified. During future frontend integration:

- Frontend uses `NgoOrganization.verificationStatus: "verified" | "pending_review" | "suspended"`, whereas backend uses `"pending" | "verified" | "rejected"`.
- Frontend fields `name`, `address`, `coordinatorName`, `coordinatorPhone`, `dailyMealCapacity`, and `reviewNote` map to backend `organizationName`, `addressLine` + `city`/`district`/`state`/`postalCode` + `location`, `contactPerson`, `contactPhone`, `maxMealCapacity`, and admin-only `verificationNotes`.
- Frontend `AdminNgosPage` currently shows placeholder `submittedDocuments` labels and a `Suspend` action; backend Module 4 implements `approve` and `reject` (with mandatory `reason`) while keeping user account suspension under user management.

## Food Rescue Matching Engine (Module 5)

Module 5 introduces `backend/src/modules/matching/` with a dedicated `FoodOffer` collection (`food_offers`), keeping the offer lifecycle cleanly separated from `FoodListing`.

### Eligibility Rules

An NGO candidate is eligible only when **all** hard rules pass:

- **NGO state:** `verificationStatus === "verified"`, `isCurrentlyAccepting === true`, valid GeoJSON `location`, and `maxMealCapacity > 0`.
- **Listing state:** `status === "available"`, `safeUntil` is in the future, `quantity > 0`, and valid coordinates.
- **Food compatibility:** Exact match on `acceptedFoodTypes` (`vegetarian` -> `vegetarian`, `non_vegetarian` -> `non_vegetarian`, `vegan` -> `vegan`). `foodType: "unknown"` is excluded from automatic matching.
- **Strict capacity policy:** `listing.quantity` is compared against `ngo.maxMealCapacity` **only** when `quantityUnit === "plates"`. Non-plate units (`kg`, `packets`, `litres`) are excluded in Module 5 rather than fabricating meal-conversion estimates.
- **Geographic & safe-window feasibility:** Candidate must lie within `radiusKm` (default `25` km, max `100` km) via MongoDB `$geoNear` (`2dsphere`), and `remainingSafeMinutes` must exceed `(distanceKm / 20 km/h) * 60 + 20 min` safety buffer.

> **Distance & Travel-Time Limitation:** Geographic proximity uses straight-line spherical distance from MongoDB `$geoNear`, **not** actual road distance. `estimatedTravelMinutes` is stored as `null` until a real routing provider is integrated; the 20 km/h calculation is only a conservative feasibility heuristic.

### Deterministic Scoring Formula (`MATCHING_CONFIG`)

| Criterion | Max Points | Formula |
| --- | ---: | --- |
| Geographic proximity | 40 | `40 * max(0, 1 - distanceKm / radiusKm)` |
| Capacity suitability | 30 | `18 + 12 * min(1, quantity / maxMealCapacity)` |
| Remaining safe-window | 20 | `20 * min(1, slackMinutes / 120)` |
| NGO availability | 10 | `10` when `isCurrentlyAccepting === true` |
| **Total** | **100** | Bounded `[0, 100]`, sorted by `matchScore` desc, then `distanceKm` asc |

### Matching & Offer Endpoints

- **`POST /api/v1/listings/:id/match`** (`donor` owner only) — Accepts optional `radiusKm` (query or body, `1–100`, default `25`). Evaluates eligible NGOs, persists all ranked candidates, activates **only the highest-ranked candidate** as `pending` (`expiresAt = min(now + 5 min, listing.safeUntil)`), and stores remaining candidates as `queued` (`offeredAt: null`, `expiresAt: null`). Prevents duplicate active/queued offers per `(listingId, ngoId)` while preserving historical offers, guarantees at most one `pending` offer per listing, and keeps `listing.status === "available"`.
- **`GET /api/v1/listings/:id/offers`** (`donor` owner only) — Lists all candidate offers for the listing (including `queued`, `pending`, and historical records) with ranks, scores, and public NGO details (never exposing internal `verificationNotes` or `verifiedBy`).
- **`GET /api/v1/ngos/offers`** (`ngo` role + **verified** NGO profile) — Returns only the authenticated NGO's own actionable `pending` offers by default (and allows filtering historical `accepted`, `rejected`, `expired`, `cancelled` records; `queued` offers are never visible or queryable via `?status=queued`), including safe listing details without donor private account fields.
- **`POST /api/v1/ngos/offers/:offerId/accept`** (`ngo` role + **verified** NGO profile) — Checks offer is `pending`, not expired, and listing is `available`; atomically reserves the listing (`status: "reserved"`), marks this offer `accepted` with `respondedAt`, and cancels all remaining `pending` and `queued` offers for the listing (`status: "cancelled"`).
- **`POST /api/v1/ngos/offers/:offerId/reject`** (`ngo` role + **verified** NGO profile) — Marks a `pending`, non-expired offer `rejected` with `respondedAt` without altering `listing.status` or automatically activating `queued` offers.

### Offer Lifecycle, Expiration & Module 6 Integration Contract

- **Statuses:** `queued`, `pending`, `accepted`, `rejected`, `expired`, `cancelled`.
- **Sequential Queueing:** Only one offer per listing can be `pending` at any time (enforced both in service logic and via a MongoDB partial unique index on `{ listingId: 1 }` for `status === "pending"`). Historical `rejected`, `expired`, and `cancelled` records are preserved (no TTL auto-deletion).
- **Expiration:** Active `pending` offers set `expiresAt <= listing.safeUntil` and validate against server time on `accept`/`reject` (`409 OFFER_EXPIRED`).
- **Module 6 Handoff (`matchingService.activateNextQueuedOffer`):** After Module 6 marks a timed-out or rejected `pending` offer as `expired`/`rejected`, it calls `matchingService.activateNextQueuedOffer({ listingId, responseWindowMinutes? })` (backed by `matchingRepository.activateNextQueuedOfferForListing`). This safely verifies the listing is still `available` and non-expired (`409 LISTING_EXPIRED` if `safeUntil <= now`), verifies no `pending` offer is active (`409 ACTIVE_OFFER_ALREADY_EXISTS`), selects the lowest-`rank` `queued` offer, and atomically transitions it to `pending` with `offeredAt = now` and `expiresAt = min(now + responseWindow, listing.safeUntil)`.

### Frontend Compatibility Notes (Matching & Offers)

Inspected [matching-engine.ts](file:///Users/nalaparajuvenukumar/Desktop/foodrescue-ai/frontend/src/lib/matching-engine.ts), [OfferDetailPage.tsx](file:///Users/nalaparajuvenukumar/Desktop/foodrescue-ai/frontend/src/pages/ngo/OfferDetailPage.tsx), and [rescue-offer.ts](file:///Users/nalaparajuvenukumar/Desktop/foodrescue-ai/frontend/src/types/rescue-offer.ts) (no frontend files modified):
- Frontend `OfferStatus` uses `"recommended" | "pending" | "accepted" | "declined" | "expired"` vs. backend `"queued" | "pending" | "accepted" | "rejected" | "expired" | "cancelled"`.
- Frontend `RescueOffer` uses fabricated `estimatedTravelMinutes` and `aiMatchScore` / `matchFactors[]`; backend returns `matchScore`, structured `matchReasons.breakdown`, and `estimatedTravelMinutes: null`.

## Automatic Escalation Engine (Module 6)

Module 6 adds `escalation.service.ts` and `escalation.worker.ts` inside `backend/src/modules/matching/` to automate sequential NGO escalation without holding transactions open across offer deadlines.

### Sequential Escalation Lifecycle

1. **Listing safe-window expiration (`safeUntil <= now`):** Marks `available` listings as `expired` and transitions all remaining `pending` and `queued` offers on those listings to `expired`.
2. **Active offer timeout (`status === "pending"` and `expiresAt <= now`):** Atomically transitions timed-out `pending` offers to `expired` (conditional update prevents overwriting an offer just `accepted` or `rejected`) and immediately evaluates the next ranked `queued` candidate.
3. **Post-rejection activation:** When an NGO rejects an offer (`status: "rejected"`), the listing has zero `pending` offers and remaining `queued` candidates; the next escalation polling cycle promotes the lowest-`rank` feasible `queued` candidate to `pending`.
4. **Safe-time feasibility check:** Before activating a `queued` candidate, `computeSafeTimeFeasibility` verifies `remainingSafeMinutes > (distanceKm / 20 km/h) * 60 + 20 min` safety buffer. Infeasible queued offers are marked `expired` and skipped.
5. **Fresh deadline capped by `safeUntil`:** Activated offers receive `offeredAt = now` and `expiresAt = min(now + 5 minutes, listing.safeUntil)`.
6. **Unavailable listings:** If a listing becomes `reserved`, `cancelled`, `collected`, or `expired`, remaining `pending`/`queued` offers are closed (`cancelled` or `expired`) and escalation stops.

### Worker Polling, Startup, Shutdown & Multi-Instance Safeguards

- **Polling interval:** Controlled via `ESCALATION_POLL_INTERVAL_MS` (default `15000` ms, validated `1000–300000` ms). Processes work in bounded batches (`50` per pass) using `{ status: 1, expiresAt: 1 }` and `{ status: 1, safeUntil: 1 }` indexes.
- **Startup & shutdown:** `createServerLifecycle` in `src/server.ts` starts the worker **only** after `connectDatabase()` succeeds. On `SIGINT`/`SIGTERM`, the HTTP server closes, `worker.stop()` clears the interval and awaits any in-flight cycle, and Mongoose disconnects cleanly.
- **Overlap & error isolation:** An in-process `inFlightCycle` guard prevents overlapping ticks, and cycle errors are logged as structured JSON (`worker_poll_failed`) without crashing Express.
- **Single-process limitation & DB-level concurrency:** The in-process timer/lock coordinates only one Node.js process—it does **not** coordinate across horizontally scaled servers. Multi-instance safety relies on MongoDB atomic conditional updates (`status: "pending"` / `status: "queued"` preconditions) and the partial unique index on `{ listingId: 1 }` (`status === "pending"`), which rejects duplicate pending activations at the database layer.

## Volunteer Assignment, Pickup OTP & Delivery Verification (Module 7)

Module 7 introduces `backend/src/modules/pickups/` (`FoodRescueModel` in `food_rescues`) to execute the end-to-end physical rescue workflow after an NGO accepts a food offer.

### Rescue Lifecycle & State Transitions

`assigned` -> `in_transit` -> `delivered` (or `assigned` / `in_transit` -> `cancelled`)

- **`in_transit` (combining `picked_up` + `in_transit`):** Verifying the pickup OTP immediately confirms physical handoff at the donor venue and begins transit to the receiving NGO, so a single `in_transit` state models both cleanly without redundant hops.
- **No backward or skipped transitions:** Delivery OTP cannot be verified while `assigned`, completed `delivered` rescues cannot be cancelled or re-verified, and volunteer reassignment is permitted only while `assigned` before pickup verification.
- **Cancellation & safety:** Cancelling a rescue (`POST /api/v1/rescues/:id/cancel`, donor or NGO only, with mandatory `reason`) transitions the rescue and reserved listing to `cancelled` — never silently reopening the listing to `available` or re-entering matching (food safety recovery requires donor re-inspection and a new listing if safe).

### Volunteer Assignment Rules

- Only an authenticated `ngo` user with a **verified** NGO profile can assign/reassign volunteers (`POST /api/v1/rescues`, `PATCH /api/v1/rescues/:id/reassign`).
- The accepted `FoodOffer` must belong to the assigning NGO, the `FoodListing` must be `reserved`, and the target user must exist with `role === "volunteer"` and `accountStatus === "active"`.
- A partial unique index on `{ offerId: 1 }` (`status in ["assigned", "in_transit", "delivered"]`) prevents multiple active rescues for the same accepted offer.

### Dual-OTP Security & Retrieval Rules

- **Cryptographic generation & storage:** 6-digit OTPs are generated via `crypto.randomInt`, hashed with per-OTP random salt + HMAC-SHA256 (`OTP_HMAC_SECRET`, scoped by `purpose` and `rescueId`), and verified using `crypto.timingSafeEqual`. No plaintext OTPs are stored in MongoDB; an AES-256-GCM encrypted envelope supports authorized in-app retrieval in `development`/`test` and is cleared (`null`) upon verification or cancellation.
- **Production protection & future SMS integration:** Direct OTP retrieval endpoints (`GET /pickup-otp`, `GET /delivery-otp`) are strictly disabled when `NODE_ENV=production` (`403 OTP_DIRECT_RETRIEVAL_DISABLED_IN_PRODUCTION`), making plaintext API retrieval impossible in production. Real OTP delivery (Amazon SNS SMS / push notifications) will be integrated in a future notification module.
- **Attempt limits, expiry & cooldown:** OTPs expire after `OTP_EXPIRY_MINUTES` (default `10`), lock after `OTP_MAX_ATTEMPTS` (default `5`, returning `429 OTP_MAX_ATTEMPTS_EXCEEDED`), become unusable once verified (`409 OTP_ALREADY_USED`), and enforce `OTP_REGENERATION_COOLDOWN_SECONDS` (default `30`s) on regeneration (invalidating previous OTPs).
- **Volunteer isolation:** Volunteers have no access to `/pickup-otp` or `/delivery-otp` (`403 FORBIDDEN`), and `FoodRescue` serializers strip all OTP hashes and encrypted envelopes.

### Proof Image Storage (S3)

- Volunteers and receiving NGOs request upload URLs via `POST /api/v1/uploads/rescue-proof-presigned-url` (`users/{cognitoSub}/rescue-proofs/{uuid}-{slug}.{ext}`, JPEG/PNG/WebP, max `5 MB`).
- `POST /api/v1/rescues/:id/pickup-proof` and `POST /api/v1/rescues/:id/delivery-proof` verify S3 object ownership and `HeadObject` metadata before persisting.
- `GET /api/v1/rescues/:id/proof-urls` returns 300-second presigned `GET` URLs only to authorized rescue participants (donor, receiving NGO, assigned volunteer).

### Rescue API Endpoints (`/api/v1/rescues`)

- **NGO (`ngo` + verified):** `POST /` (assign volunteer), `GET /ngo` (list NGO rescues), `PATCH /:id/reassign`, `GET /:id/delivery-otp`, `POST /:id/delivery-otp/regenerate`, `POST /:id/verify-delivery` (atomically sets rescue -> `delivered` and listing -> `collected` while keeping offer `accepted`).
- **Volunteer (`volunteer`):** `GET /volunteer` (list assigned rescues), `POST /:id/verify-pickup` (`assigned` -> `in_transit`), `POST /:id/pickup-proof`, `POST /:id/delivery-proof`.
- **Donor (`donor`):** `GET /donor` (list donor listing rescues), `GET /:id/pickup-otp`, `POST /:id/pickup-otp/regenerate`.
- **Participants:** `GET /:id` (rescue details + append-only `auditTrail`), `GET /:id/proof-urls`, `POST /:id/cancel` (NGO or donor).

## AI Food Intelligence — Amazon Transcribe & Amazon Bedrock (Module 8)

Module 8 (`backend/src/modules/ai/`) provides authenticated donor-only AI assistance to convert voice recordings or free-text surplus descriptions into strict Zod-validated `FoodListing` suggestions without automatically publishing listings or certifying food safety.

### Architecture & Flows

- **Direct text extraction (`POST /api/v1/ai/extract-food-details`):**
  `Text (+ optional private S3 image if enabled) -> Amazon Bedrock Runtime Converse API -> strict Zod validation -> MongoDB AiExtraction -> Donor review & manual confirmation`
- **Voice-to-food extraction:**
  1. Donor requests a presigned audio PUT URL (`POST /api/v1/ai/audio/presigned-url`).
  2. Frontend uploads audio directly to the private S3 bucket under `users/{cognitoSub}/ai-audio/`.
  3. Donor starts an async transcription job (`POST /api/v1/ai/audio/transcriptions`), verifying ownership, MIME type, byte limit, and no duplicate active/completed job for that `objectKey`.
  4. Frontend polls `GET /api/v1/ai/audio/transcriptions/:jobId` (non-blocking). Once Amazon Transcribe returns `COMPLETED`, the backend atomically claims extraction processing (`processingExtraction` + `extractionId: null`), invokes Bedrock **once**, stores the `AiExtraction` record, deletes the temporary S3 audio object (when `TRANSCRIBE_DELETE_AUDIO_AFTER_PROCESSING=true`), and marks the job `completed`. Subsequent polls return the cached `extraction` without calling Transcribe or Bedrock again.
  5. Donor retrieves saved suggestions via `GET /api/v1/ai/extractions/:id` and manually edits/confirms fields before submitting `POST /api/v1/listings`.

### Bedrock & Transcribe Configuration

No model IDs or credentials are hardcoded; runtime authentication uses the default AWS SDK credential provider chain (IAM role in production).

| Environment Variable | Purpose | Default |
|---|---|---|
| `BEDROCK_MODEL_ID` | Bedrock model ID (e.g., `anthropic.claude-3-haiku-20240307-v1:0`) | Unset (`503` on AI calls until set) |
| `BEDROCK_ENABLE_IMAGE_INPUT` | Enables optional donor S3 image input on text extraction (`true`/`false`) | `false` |
| `BEDROCK_REQUEST_TIMEOUT_MS` | Request `AbortController` timeout per Bedrock call | `15000` |
| `BEDROCK_MAX_INPUT_CHARS` | Maximum donor text characters sent to Bedrock | `4000` |
| `TRANSCRIBE_LANGUAGE_CODE` | Default BCP-47 locale for speech transcription | `en-IN` |
| `TRANSCRIBE_SUPPORTED_LANGUAGES` | Comma-separated allowlist of allowed Transcribe language codes | `en-IN,en-US,hi-IN` |
| `TRANSCRIBE_MAX_AUDIO_BYTES` | Max audio size verified on presign & S3 `HeadObject` | `5242880` (5 MB) |
| `TRANSCRIBE_MAX_DURATION_SECONDS` | Optional client-reported audio duration cap | `120` |
| `TRANSCRIBE_TIMEOUT_SECONDS` | Max server age before a transcription job transitions to `timed_out` | `300` |
| `TRANSCRIBE_DELETE_AUDIO_AFTER_PROCESSING` | Best-effort S3 deletion of temporary audio after completion/failure/timeout | `true` |
| `AI_RATE_LIMIT_MAX_REQUESTS` | Per-donor sliding/window request limit across `/api/v1/ai/*` | `20` |
| `AI_RATE_LIMIT_WINDOW_MS` | Per-donor AI rate-limit window in milliseconds | `60000` |

### Supported Audio & Language Behavior

- Accepted audio MIME types: `audio/webm`, `audio/mp4`, `audio/mpeg`, `audio/wav`, `audio/ogg` (matching browser `MediaRecorder` WebM recordings as well as mobile audio uploads).
- Amazon Transcribe requires an explicit `LanguageCode`; automatic language detection is disabled. Only codes listed in `TRANSCRIBE_SUPPORTED_LANGUAGES` are accepted (`en-IN` default).

### Safety, Security & Cost Controls

- **Food safety restrictions:** AI never certifies food safety, fabricates quantities/timestamps/coordinates, or extends expired windows. Every response forces `confirmationRequired: true` and attaches a mandatory donor-verification safety warning. Unknown values remain `null` (`unknown` for `foodType`) and appear in `missingFields`.
- **Prompt-injection isolation & untrusted output validation:** System rules are passed separately via Bedrock's `system` parameter; donor text is JSON-escaped inside `<donor_input>` tags; model output is parsed with a `.strict()` Zod schema rejecting unexpected keys or invalid enums (`502 AI_INVALID_RESPONSE`).
- **Cost & abuse controls:** Input character caps, 5 MB audio limit, per-donor rate limiting (`429 AI_USER_RATE_LIMITED`), bounded retries (max 2 on transient throttling/5xx errors), `AbortController` timeouts (`504`), partial unique index preventing duplicate Transcribe jobs on the same S3 audio key (`409 DUPLICATE_TRANSCRIPTION_JOB`), idempotent Bedrock caching per completed job, and automatic S3 temporary audio cleanup.

### Required IAM Permissions & Manual AWS Setup

Attach an IAM role to the backend compute environment (no static AWS keys in code):

- **Amazon Bedrock:** `bedrock:InvokeModel` on your selected `BEDROCK_MODEL_ID` foundation/inference profile ARN (plus model access enabled in the Bedrock console for your `AWS_REGION`).
- **Amazon Transcribe:** `transcribe:StartTranscriptionJob` and `transcribe:GetTranscriptionJob`.
- **Amazon S3 (private bucket):** `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` scoped to `arn:aws:s3:::<S3_BUCKET_NAME>/users/*/ai-audio/*`, plus `s3:GetObject` on `users/*/food-listings/*` when `BEDROCK_ENABLE_IMAGE_INPUT=true`.
- **Temporary audio fallback lifecycle:** Configure an S3 Lifecycle rule to expire objects under `users/*/ai-audio/` after 1 day in case a donor uploads audio without polling completion.

### Known Limitations

- Optional image input depends on selecting a multimodal-capable Bedrock model and setting `BEDROCK_ENABLE_IMAGE_INPUT=true`; when disabled, image keys return `400 AI_IMAGE_INPUT_DISABLED` while text extraction remains operational.
- Actual audio duration is validated from optional request metadata and constrained by the `5 MB` size cap; raw audio codec headers are not transcode-inspected server-side prior to Transcribe submission.
- Per-donor AI rate limiting uses an in-process memory store (single backend instance scope); horizontally scaled deployments should add a shared store or API edge rate limit.

## Impact Analytics and Reporting (Module 9)

Module 9 (`backend/src/modules/analytics/`) provides MongoDB aggregation-based impact reporting backed strictly by operational database records (`FoodRescue`, `FoodListing`, `FoodOffer`, `Ngo`, `User`).

### Completed Rescue & Quantity Rules

- **Completed impact qualification:** Only rescues with `FoodRescue.status === "delivered"` qualify as completed rescues. Rescues in `assigned`, `in_transit`, or `cancelled` states, as well as accepted `FoodOffer` records without a delivered rescue, are excluded from completed counts and rescued quantities.
- **Quantity aggregation by unit:** Delivered `FoodListing.quantity` values are summed separately per unit (`plates`, `kg`, `packets`, `litres`) inside `quantityRescuedByUnit` / `quantityReceivedByUnit`. Units are never mixed or converted into fabricated meal/environmental estimates.
- **Timezone & date bucketing:** All trend aggregations execute in **UTC** using `deliveredAt = deliveryOtp.verifiedAt ?? updatedAt`. Date-only filters (`YYYY-MM-DD`) normalize `startDate` to `00:00:00.000Z` and `endDate` to `23:59:59.999Z`.
  - `daily`: `YYYY-MM-DD` (`%Y-%m-%d`)
  - `weekly`: ISO-8601 week `YYYY-Www` (`%G-W%V`)
  - `monthly`: `YYYY-MM` (`%Y-%m`)

### Analytics Endpoints & Role Permissions

| Endpoint | Required Role / Access | Scope & Returned Metrics |
|---|---|---|
| `GET /api/v1/analytics/overview` | Authenticated (`requireAuth()`) | Platform totals (listings, completed/cancelled/active rescues, verified NGOs, donors, volunteers, unit quantities, unique participating donors/NGOs) |
| `GET /api/v1/analytics/trends` | Authenticated (`requireAuth()`) | UTC time-series (`daily`/`weekly`/`monthly`) of completed rescues & unit quantities with `startDate`/`endDate` filtering |
| `GET /api/v1/analytics/donor` | `donor` | Authenticated donor's listing counts, completed rescues, unit totals, paginated recent deliveries (max `limit=50`), and completion trend |
| `GET /api/v1/analytics/ngo` | Verified `ngo` (`NGO_NOT_VERIFIED` if pending/rejected) | Authenticated NGO's accepted offers, completed/active/cancelled rescues, unit totals, paginated recent deliveries, and trend |
| `GET /api/v1/analytics/volunteer` | `volunteer` | Authenticated volunteer's assignments, deliveries, active/cancelled counts, `deliveryCompletionRate` (`totalCompletedDeliveries / totalAssignedRescues`), and paginated history |
| `GET /api/v1/admin/analytics/overview` | `admin` | Platform overview + `filteredReport` scoped by `startDate`, `endDate`, `status`, `category`, `foodType`, `city`, and `district` |
| `GET /api/v1/admin/analytics/trends` | `admin` | Filtered UTC time-series (`interval`, `startDate`, `endDate`, `category`, `foodType`, `city`, `district`; returns `[]` if `status !== "delivered"`) |

### Privacy & Schema Limitations

- **No PII or internal secrets:** Analytics responses omit emails, phone numbers, `cognitoSub`, admin `verificationNotes`, OTP hashes/envelopes, and S3 object keys. Actor-scoped endpoints derive identity strictly from `req.user.id` (rejecting unknown query parameters such as `?donorId=`).
- **`city` / `district` filtering limitation:** `FoodListing` stores free-text `pickupAddress` rather than separate `city`/`district` columns, so admin `city` and `district` filters match against the receiving `Ngo` document (`ngos.city` and `ngos.district`).

## Notification and Communication System (Module 10)

Module 10 (`backend/src/modules/notifications/`) provides persistent MongoDB-backed in-app notifications across matching, automatic escalation, volunteer rescue execution, and NGO verification workflows.

### Notification Model & Retention Policy

`NotificationModel` stores documents in `notifications` with strict `NOTIFICATION_TYPES` and `NOTIFICATION_ENTITY_TYPES` enums:
- Fields: `recipientId`, `type`, `title`, `message`, `relatedEntityType`, `relatedEntityId`, `idempotencyKey` (unique, stripped from API responses), `readAt`, `expiresAt`, `createdAt`, `updatedAt`.
- Indexes: `{ recipientId: 1, createdAt: -1 }`, `{ recipientId: 1, readAt: 1, createdAt: -1 }`, unique `{ idempotencyKey: 1 }`, and partial TTL index on `expiresAt` (`90`-day default retention window).

### Event-to-Recipient Mapping

| Event Type | Triggered After | Recipient(s) |
|---|---|---|
| `food_offer_received` | Rank #1 `pending` offer persisted (`POST /listings/:id/match`) | Pending NGO user (`ngo.userId`; queued NGOs are never notified) |
| `food_offer_accepted` | NGO accepts offer & listing reserves | Donor (`listing.donorId`) |
| `food_offer_rejected` | NGO rejects pending offer | Donor (`offer.donorId`) |
| `food_offer_expired` | Pending offer expires via escalation timeout or expired response | Timed-out NGO user (`ngo.userId`) |
| `next_ngo_offer_activated` | Escalation activates next ranked queued offer as `pending` | Newly activated NGO user (`ngo.userId`) |
| `food_listing_expired` | `safeUntil` passes without rescue | Donor (`listing.donorId`) |
| `rescue_assigned` | Rescue created or reassigned | Assigned Volunteer (`rescue.volunteerId`) |
| `rescue_reassigned` | Volunteer changed before pickup | Previous Volunteer (`previousVolunteerId`) |
| `pickup_verified` | Pickup OTP verified (`assigned` -> `in_transit`) | Donor (`rescue.donorId`) & receiving NGO user (`rescue.ngoUserId`) |
| `delivery_completed` | Delivery OTP verified (`in_transit` -> `delivered`) | Donor (`rescue.donorId`) & assigned Volunteer (`rescue.volunteerId`) |
| `rescue_cancelled` | Rescue cancelled pre-delivery | Participants (`donorId`, `ngoUserId`, `volunteerId`) excluding `actorId` |
| `ngo_verification_approved` | Admin approves NGO | NGO user (`ngo.userId`) |
| `ngo_verification_rejected` | Admin rejects NGO | NGO user (`ngo.userId`, public message only; omits internal notes) |

### Idempotency & Failure Handling

- **Deterministic idempotency keys:** Each domain notification computes a deterministic `idempotencyKey` (combining event type, entity ID, recipient user ID, and transition marker where repeatable) enforced by a unique MongoDB index so repeated escalation worker runs and concurrent retries never create duplicates.
- **Post-commit failure isolation:** Notifications are dispatched **only after** the underlying state transition succeeds. Failures are caught and logged as structured JSON (`notification_delivery_failed`) without rolling back or corrupting completed rescues, offers, or verifications.
- **No sensitive leaks:** Payloads omit OTP values/hashes, internal `verificationNotes`, cancellation reasons, `idempotencyKey`, S3 keys, emails, and phone numbers.

### Notification API Endpoints (`/api/v1/notifications`)

All routes require `requireAuth()` and scope strictly to `req.user.id`:
- `GET /api/v1/notifications` — Paginated recipient notifications (`page` default `1`, `limit` default `20`, max `50`, optional `unreadOnly=true`, sorted newest first).
- `GET /api/v1/notifications/unread-count` — Returns `{ unreadCount }`.
- `PATCH /api/v1/notifications/:notificationId/read` — Atomically marks one owned notification as read (`404` if missing or owned by another user, `400` on invalid ObjectId).
- `PATCH /api/v1/notifications/read-all` — Atomically marks all unread notifications for the authenticated user as read (`{ markedCount }`).

### Future External Channel Integration

`NotificationService` encapsulates domain event dispatch cleanly behind `emitSafe(...)`; future Amazon SNS SMS, Amazon SES email, or mobile push adapters can subscribe to `NotificationService` emissions or consume a background dispatcher without redesigning the `notifications` schema or existing rescue/matching workflows.

## Frontend–Backend Compatibility & Operational Endpoints (Phase 4)

The following read-only compatibility endpoints support upcoming frontend integration without weakening existing authorization boundaries:

### 1. Eligible Volunteer Discovery (`GET /api/v1/ngos/volunteers/eligible`)
- **Authorization:** Authenticated user with role `ngo` and an active `verified` NGO profile (`403 NGO_NOT_VERIFIED` for pending/rejected NGOs, `404 NGO_PROFILE_NOT_FOUND` if unregistered, `403` for non-NGOs).
- **Behavior:** Returns paginated active users with `role === "volunteer"` (`page` default `1`, `limit` default `20`, max `50`).
- **Privacy:** Returns only `{ id, fullName, phoneNumber }` plus `pagination`; omits `cognitoSub`, `email`, and internal account fields.

### 2. Enriched Participant Rescue Details (`GET /api/v1/rescues/:id`)
- **Authorization:** Strict participant isolation (`donorId`, receiving `ngoUserId`, or assigned `volunteerId`); non-participants and missing IDs both return `404 RESCUE_NOT_FOUND` to prevent enumeration. `GET /api/v1/listings/:id` remains donor-only.
- **Behavior:** Returns `{ rescue, listing, ngo }` containing safe pickup food summary (`foodName`, `description`, `category`, `quantity`, `quantityUnit`, `foodType`, `preparedAt`, `safeUntil`, `pickupAddress`, `location`, `status`) and destination NGO summary (`id`, `organizationName`, `addressLine`, `city`, `district`, `state`, `postalCode`, `location`).
- **Privacy:** Never exposes plaintext OTPs, OTP hashes, internal NGO `verificationNotes`, private contact emails/phones, or raw listing S3 `objectKey`s.

### 3. Admin Read-Only Operational Feeds
- **`GET /api/v1/admin/listings`**: Admin-only paginated listing feed (`page`, `limit` 1–50, optional `status`, `category`, `foodType`), returning `{ success: true, data, meta }`. Reports `imageCount` without S3 `objectKey`s.
- **`GET /api/v1/admin/rescues`**: Admin-only paginated rescue feed (`page`, `limit` 1–50, optional `status`), returning `{ success: true, data, meta }`. Joins `listingFoodName`/`listingQuantity`/`listingQuantityUnit` and `ngoOrganizationName` via MongoDB `$lookup` while omitting OTP hashes/secrets and S3 `objectKey`s.
- Both feeds are strictly read-only with no moderation, status-mutation, or deletion routes.

## Role Provisioning Architecture

Self-service role escalation through signup or `/users/me` endpoints is explicitly prohibited (`role` is never accepted from client requests):

1. **Food Donors (`donor`):** Default application role automatically assigned on first authenticated `GET /api/v1/auth/me` synchronization after Cognito sign-up.
2. **NGOs (`ngo`):** Provisioned through a controlled onboarding flow (Cognito User Pool group / administrator role assignment on the User record), followed by `POST /api/v1/ngos/profile` (always starts `verificationStatus: "pending"`). Only an `admin` can transition an NGO to `verified` or `rejected` via `/api/v1/admin/ngos/:id/approve` and `/api/v1/admin/ngos/:id/reject`.
3. **Volunteers (`volunteer`):** Provisioned via controlled administrative onboarding (or verified Cognito/administrative assignment) setting `role: "volunteer"` and `accountStatus: "active"` in MongoDB. Active volunteers then become discoverable by verified NGOs via `GET /api/v1/ngos/volunteers/eligible`.
4. **Platform Admins (`admin`):** Provisioned strictly out-of-band by platform operators (seed script, database migration, or designated Cognito administrator onboarding). No API endpoint creates or promotes admin accounts.

## S3 Bucket CORS & Orphan Cleanup (Module 3 Reference)

Keep **Block All Public Access** enabled on the private S3 bucket and configure CORS only for your frontend origins (`http://localhost:5173` and your Amplify domain) allowing `PUT` with `Content-Type` and `Content-Length`. Orphaned S3 objects uploaded without a completed `POST /api/v1/listings` call should be expired via an S3 Lifecycle rule on `users/`.

## Project Structure

```text
backend/
├── src/
│   ├── config/
│   │   ├── database.ts             # Mongoose connection, events & graceful disconnect
│   │   ├── env.ts                  # Dotenv loading & Zod env validation
│   │   └── lifecycle.ts            # Server startup, DB-gated worker & shutdown lifecycle
│   ├── middleware/
│   │   ├── auth.middleware.ts      # verifyCognitoToken, requireAuth(), requireRole(...roles)
│   │   ├── error.middleware.ts     # Centralized Express error handler
│   │   └── not-found.middleware.ts
│   ├── modules/
│   │   ├── admin/                  # Admin NGO verification, operational feeds & /api/v1/admin routes
│   │   ├── ai/                     # Bedrock & Transcribe extraction service, models & /ai routes
│   │   ├── analytics/              # MongoDB impact analytics repository, service, controller & routes
│   │   ├── auth/                   # Cognito JWT verification & GET /auth/me
│   │   ├── health/                 # Health check endpoint
│   │   ├── listings/               # FoodListing model, validation, service, controller & routes
│   │   ├── matching/               # FoodOffer model, matching, escalation service & worker
│   │   ├── ngos/                   # NGO model, validation, service, controller & routes
│   │   ├── notifications/          # Persistent in-app notifications model, idempotent service & routes
│   │   ├── pickups/                # FoodRescue model, dual-OTP service, proof attachments & routes
│   │   ├── users/                  # Mongoose User model & /users/me endpoints
│   │   └── uploads/                # S3 presigned URL generation & HeadObject verification
│   ├── routes/
│   │   └── index.ts                # /api/v1 router
│   ├── types/
│   │   └── express.d.ts            # Express Request augmentation (req.auth, req.user)
│   ├── utils/
│   │   ├── apiError.ts             # Operational ApiError class
│   │   └── asyncHandler.ts         # Async route wrapper
│   ├── app.ts                      # Express app, Helmet, CORS, JSON parser, error pipeline
│   └── server.ts                   # Bootstrap, escalation worker lifecycle & graceful shutdown
├── tests/
│   ├── ai.test.ts                  # Module 8 tests
│   ├── analytics.test.ts           # Module 9 tests
│   ├── auth-and-users.test.ts      # Module 2 tests
│   ├── escalation.test.ts          # Module 6 tests
│   ├── listings-and-uploads.test.ts# Module 3 tests
│   ├── matching.test.ts            # Module 5 tests
│   │   ├── ngos.test.ts                # Module 4 tests
│   │   ├── notifications.test.ts       # Module 10 tests
│   │   ├── phase4-compatibility.test.ts# Phase 4 compatibility & role isolation tests
│   │   └── pickups.test.ts             # Module 7 tests
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```
