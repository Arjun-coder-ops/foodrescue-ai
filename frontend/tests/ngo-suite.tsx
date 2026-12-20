import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  RequireAuth,
  RequireRole,
  RequireVerifiedNgo,
} from "@/components/auth/RouteGuards";
import { NgoNotificationPopover } from "@/components/common/NotificationCenterPopover";
import { ThemeProvider } from "@/components/theme-provider";
import {
  NgoOrganizationCard,
  NgoProfilePanel,
  NgoRescueDispatchView,
  NgoVolunteerAssignCard,
} from "@/components/ngo";
import { validateNgoProfileForm } from "@/components/ngo/NgoProfilePanel";
import { AuthContext, type AuthContextValue } from "@/context/AuthContext";
import { DemoStoreProvider } from "@/context/DemoStoreContext";
import { NgoMarketplacePage } from "@/pages/ngo/NgoMarketplacePage";
import { OfferDetailPage } from "@/pages/ngo/OfferDetailPage";
import { PickupDispatchPage } from "@/pages/pickup/PickupDispatchPage";
import { AuthApiError, createAuthApiClient } from "@/services/auth-api";
import {
  createNgoApiClient,
  formatBackendApiError,
} from "@/services/ngo-api";
import type { AuthenticatedUserProfile } from "@/types/auth";
import type {
  BackendNgoOfferView,
  BackendNotification,
  BackendPublicFoodRescue,
  BackendPublicNgoProfile,
} from "@/types/ngo-api";

function makeNgoUser(
  ngoVerificationStatus: AuthenticatedUserProfile["ngoVerificationStatus"] = "verified"
): AuthenticatedUserProfile {
  return {
    id: "6765a1000000000000000020",
    cognitoSub: "cognito-ngo-sub-1",
    email: "ops@sevakitchen.org",
    fullName: "Meera Deshmukh",
    phoneNumber: "+919825011420",
    role: "ngo",
    accountStatus: "active",
    ngoVerificationStatus,
    createdAt: "2026-12-20T00:00:00.000Z",
    updatedAt: "2026-12-20T00:00:00.000Z",
  };
}

function makeAuthValue(
  user: AuthenticatedUserProfile = makeNgoUser(),
  accessToken: string | null = "ngo-jwt-token"
): AuthContextValue {
  return {
    status: "authenticated",
    user,
    authError: null,
    isCognitoConfigured: true,
    missingCognitoVars: [],
    cognitoConfigError: null,
    signIn: async () => user,
    registerDonor: async () => ({
      userConfirmed: false,
      destination: "n***@sevakitchen.org",
    }),
    confirmRegistration: async () => {},
    resendVerificationCode: async () => "n***@sevakitchen.org",
    signOut: async () => {},
    refreshSession: async () => user,
    getAccessToken: async () => accessToken,
    clearAuthError: () => {},
  };
}

function makeNgoProfile(
  overrides: Partial<BackendPublicNgoProfile> = {}
): BackendPublicNgoProfile {
  return {
    id: "6765c3000000000000000201",
    organizationName: "Seva Kitchen Foundation",
    registrationNumber: "REG-2026-01",
    description: "Night community kitchen in Central Vadodara",
    contactPerson: "Meera Deshmukh",
    contactPhone: "+919825011420",
    contactEmail: "ops@sevakitchen.org",
    addressLine: "18 Palace Road",
    city: "Vadodara",
    district: "Raopura",
    state: "Gujarat",
    postalCode: "390001",
    location: { type: "Point", coordinates: [73.2001, 22.3012] },
    acceptedFoodTypes: ["vegetarian", "vegan"],
    maxMealCapacity: 250,
    operatingHours: { open: "08:00", close: "22:00" },
    operatingDays: ["monday", "tuesday", "wednesday"],
    isCurrentlyAccepting: true,
    verificationStatus: "verified",
    verifiedAt: "2026-12-20T09:00:00.000Z",
    createdAt: "2026-12-20T08:00:00.000Z",
    updatedAt: "2026-12-20T09:00:00.000Z",
    ...overrides,
  };
}

function makeOfferView(
  overrides: Partial<BackendNgoOfferView> = {}
): BackendNgoOfferView {
  return {
    id: "6765d4000000000000000301",
    listingId: "6765b2000000000000000101",
    ngoId: "6765c3000000000000000201",
    donorId: "6765a1000000000000000010",
    rank: 1,
    matchScore: 91.5,
    matchReasons: {
      distanceKm: 2.4,
      foodCompatibility: "Vegetarian compatible",
      capacityFit: "80/250 meals fit",
      remainingSafeMinutes: 180,
      heuristicNote: "Straight-line distance only; not live traffic routing.",
      breakdown: {
        proximityScore: 36,
        capacityScore: 28,
        safeWindowScore: 17.5,
        availabilityScore: 10,
      },
    },
    distanceKm: 2.4,
    estimatedTravelMinutes: null,
    status: "pending",
    offeredAt: "2026-12-20T10:00:00.000Z",
    respondedAt: null,
    expiresAt: "2099-12-20T10:05:00.000Z",
    createdAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-20T10:00:00.000Z",
    listing: {
      id: "6765b2000000000000000101",
      foodName: "Hot Dal & Rice Trays",
      description: "Sealed stainless gastro pans",
      category: "cooked_meal",
      quantity: 80,
      quantityUnit: "plates",
      foodType: "vegetarian",
      preparedAt: "2026-12-20T09:30:00.000Z",
      safeUntil: "2099-12-20T15:00:00.000Z",
      pickupAddress: "Alkapuri Road, Vadodara",
      location: { type: "Point", coordinates: [73.1812, 22.3072] },
      status: "available",
    },
    ...overrides,
  };
}

function makeRescue(
  overrides: Partial<BackendPublicFoodRescue> = {}
): BackendPublicFoodRescue {
  return {
    id: "6765e5000000000000000401",
    listingId: "6765b2000000000000000101",
    offerId: "6765d4000000000000000301",
    donorId: "6765a1000000000000000010",
    ngoId: "6765c3000000000000000201",
    ngoUserId: "6765a1000000000000000020",
    volunteerId: "6765a1000000000000000030",
    assignedBy: "6765a1000000000000000020",
    assignedAt: "2026-12-20T10:10:00.000Z",
    status: "assigned",
    pickupOtpStatus: {
      generated: true,
      expiresAt: "2099-12-20T10:20:00.000Z",
      verifiedAt: null,
      attempts: 0,
      maxAttempts: 5,
    },
    deliveryOtpStatus: {
      generated: true,
      expiresAt: "2099-12-20T10:20:00.000Z",
      verifiedAt: null,
      attempts: 0,
      maxAttempts: 5,
    },
    pickupProof: null,
    deliveryProof: null,
    cancelledAt: null,
    cancelledBy: null,
    cancellationReason: null,
    auditTrail: [
      {
        eventType: "rescue_assigned",
        actorId: "6765a1000000000000000020",
        timestamp: "2026-12-20T10:10:00.000Z",
      },
    ],
    createdAt: "2026-12-20T10:10:00.000Z",
    updatedAt: "2026-12-20T10:10:00.000Z",
    ...overrides,
  };
}

export async function testNgoProfileCreateRetrieveUpdateSubmitAndStates(): Promise<void> {
  const requests: Array<{ method: string; url: string; body?: unknown }> = [];
  let currentProfile = makeNgoProfile({ verificationStatus: "pending", verifiedAt: null });

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body =
      typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    requests.push({ method, url, body });

    if (method === "GET" && url.endsWith("/ngos/profile/me")) {
      return new Response(JSON.stringify({ ngo: currentProfile }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (method === "POST" && url.endsWith("/ngos/profile")) {
      currentProfile = makeNgoProfile({
        organizationName: body.organizationName,
        verificationStatus: "pending",
        verifiedAt: null,
      });
      return new Response(JSON.stringify({ ngo: currentProfile }), {
        status: 201,
        headers: { "content-type": "application/json" },
      });
    }
    if (method === "PATCH" && url.endsWith("/ngos/profile/me")) {
      currentProfile = makeNgoProfile({
        ...currentProfile,
        maxMealCapacity: body.maxMealCapacity ?? currentProfile.maxMealCapacity,
        verificationStatus: "rejected",
      });
      return new Response(JSON.stringify({ ngo: currentProfile }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (method === "POST" && url.endsWith("/ngos/profile/submit")) {
      currentProfile = makeNgoProfile({
        ...currentProfile,
        verificationStatus: "pending",
      });
      return new Response(JSON.stringify({ ngo: currentProfile }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response("{}", { status: 404 });
  };

  const ngoApi = createNgoApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: mockFetch,
    }),
    getAccessToken: async () => "ngo-jwt-1",
    fetchImpl: mockFetch,
  });

  // Validation enforces Indian 6-digit PIN, coordinates, phone, and acceptedFoodTypes
  const badPin = validateNgoProfileForm({
    organizationName: "Seva Kitchen",
    registrationNumber: "",
    description: "",
    contactPerson: "Meera",
    contactPhone: "+919825011420",
    contactEmail: "ops@sevakitchen.org",
    addressLine: "18 Palace Road",
    city: "Vadodara",
    district: "Raopura",
    state: "Gujarat",
    postalCode: "01234",
    latitudeInput: "22.3",
    longitudeInput: "73.2",
    acceptedFoodTypes: ["vegetarian"],
    maxMealCapacity: "150",
    openTime: "08:00",
    closeTime: "22:00",
    operatingDays: ["monday"],
    isCurrentlyAccepting: true,
  });
  assert.equal(badPin.ok, false);

  const validForm = validateNgoProfileForm({
    organizationName: "Seva Kitchen Foundation",
    registrationNumber: "REG-1",
    description: "Kitchen",
    contactPerson: "Meera",
    contactPhone: "+919825011420",
    contactEmail: "OPS@SevaKitchen.org",
    addressLine: "18 Palace Road",
    city: "Vadodara",
    district: "Raopura",
    state: "Gujarat",
    postalCode: "390001",
    latitudeInput: "22.3012",
    longitudeInput: "73.2001",
    acceptedFoodTypes: ["vegetarian", "vegan"],
    maxMealCapacity: "250",
    openTime: "08:00",
    closeTime: "22:00",
    operatingDays: ["monday"],
    isCurrentlyAccepting: true,
  });
  assert.equal(validForm.ok, true);
  if (!validForm.ok) throw new Error("Expected valid NGO form");
  assert.deepEqual(validForm.value.location.coordinates, [73.2001, 22.3012]);

  const registered = await ngoApi.registerProfile(validForm.value);
  assert.equal(registered.verificationStatus, "pending");

  const fetched = await ngoApi.getMyProfile();
  assert.equal(fetched.organizationName, "Seva Kitchen Foundation");

  const updated = await ngoApi.updateMyProfile({ maxMealCapacity: 300 });
  assert.equal(updated.maxMealCapacity, 300);

  const resubmitted = await ngoApi.submitForVerification();
  assert.equal(resubmitted.verificationStatus, "pending");

  // Pending, rejected, and verified profile panels render real states without fake admin approval buttons
  const pendingHtml = renderToStaticMarkup(
    <NgoProfilePanel
      ngoApi={ngoApi}
      profile={makeNgoProfile({ verificationStatus: "pending", verifiedAt: null })}
      onProfileUpdated={() => {}}
    />
  );
  assert.ok(pendingHtml.includes("Awaiting administrator verification"));
  assert.equal(pendingHtml.includes("Approve NGO"), false);

  const rejectedHtml = renderToStaticMarkup(
    <NgoProfilePanel
      ngoApi={ngoApi}
      profile={makeNgoProfile({ verificationStatus: "rejected", verifiedAt: null })}
      onProfileUpdated={() => {}}
    />
  );
  assert.ok(rejectedHtml.includes("Verification rejected"));
  assert.ok(rejectedHtml.includes("Resubmit for verification"));

  const verifiedCardHtml = renderToStaticMarkup(
    <NgoOrganizationCard ngo={makeNgoProfile({ verificationStatus: "verified" })} />
  );
  assert.ok(verifiedCardHtml.includes("Seva Kitchen Foundation"));
  assert.ok(verifiedCardHtml.includes("Verified NGO"));
}

export async function testMarketplaceOffersAcceptRejectAndConflicts(): Promise<void> {
  const urls: string[] = [];
  const pendingOffer = makeOfferView({ status: "pending" });
  const acceptedOffer = makeOfferView({
    id: "6765d4000000000000000302",
    status: "accepted",
  });

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    urls.push(`${method} ${url}`);

    if (method === "GET" && url.includes("/ngos/offers?")) {
      const statusParam = new URL(url).searchParams.get("status");
      const list =
        statusParam === "pending"
          ? [pendingOffer]
          : statusParam === "accepted"
            ? [acceptedOffer]
            : [];
      return new Response(
        JSON.stringify({
          offers: list,
          pagination: { page: 1, limit: 50, total: list.length, totalPages: list.length > 0 ? 1 : 0 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "GET" && url.endsWith(`/ngos/offers/${acceptedOffer.id}`)) {
      return new Response(JSON.stringify({ offer: acceptedOffer }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (method === "GET" && url.includes("/ngos/offers/")) {
      return new Response(
        JSON.stringify({
          error: { code: "OFFER_NOT_FOUND", message: "Offer not found." },
        }),
        { status: 404, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "POST" && url.endsWith(`/ngos/offers/${pendingOffer.id}/accept`)) {
      return new Response(
        JSON.stringify({
          offer: { ...pendingOffer, status: "accepted" },
          listing: { ...pendingOffer.listing, status: "reserved" },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "POST" && url.endsWith(`/ngos/offers/${pendingOffer.id}/reject`)) {
      return new Response(
        JSON.stringify({ offer: { ...pendingOffer, status: "rejected" } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "POST" && url.endsWith("/ngos/offers/expired-offer/accept")) {
      return new Response(
        JSON.stringify({
          error: {
            code: "OFFER_EXPIRED",
            message: "Offer has expired and can no longer be accepted.",
          },
        }),
        { status: 409, headers: { "content-type": "application/json" } }
      );
    }
    return new Response("{}", { status: 404 });
  };

  const ngoApi = createNgoApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: mockFetch,
    }),
    getAccessToken: async () => "ngo-jwt-verified",
    fetchImpl: mockFetch,
  });

  const offersRes = await ngoApi.listOffers({
    status: "pending",
    page: 1,
    limit: 10,
  });
  assert.equal(offersRes.offers.length, 1);
  assert.equal(offersRes.offers[0].status, "pending");
  assert.ok(urls[0].includes("/ngos/offers?page=1&limit=10&status=pending"));

  const foundDirect = await ngoApi.getOfferById(acceptedOffer.id);
  assert.equal(foundDirect.id, acceptedOffer.id);
  assert.equal(foundDirect.listing?.foodName, "Hot Dal & Rice Trays");

  await assert.rejects(
    () => ngoApi.getOfferById("nonexistent-offer-id"),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 404 &&
      err.code === "OFFER_NOT_FOUND"
  );

  const accepted = await ngoApi.acceptOffer(pendingOffer.id);
  assert.equal(accepted.offer.status, "accepted");
  assert.equal(accepted.listing.status, "reserved");

  const rejected = await ngoApi.rejectOffer(pendingOffer.id);
  assert.equal(rejected.offer.status, "rejected");

  // Expired / already-processed 409 conflict handling
  await assert.rejects(
    () => ngoApi.acceptOffer("expired-offer"),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 409 &&
      err.code === "OFFER_EXPIRED"
  );

  // SSR Marketplace and OfferDetail render cleanly with no demo EscalationWorkflowPanel
  const marketplaceHtml = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/ngo"]}>
      <ThemeProvider>
        <AuthContext.Provider value={makeAuthValue(makeNgoUser("verified"))}>
          <Routes>
            <Route
              path="/ngo"
              element={<NgoMarketplacePage ngoApi={ngoApi} />}
            />
          </Routes>
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  assert.ok(marketplaceHtml.includes("NGO Marketplace &amp; Verification"));
  assert.equal(marketplaceHtml.includes("8-min SLA"), false);

  const offerDetailHtml = renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/ngo/offers/${pendingOffer.id}`]}>
      <ThemeProvider>
        <AuthContext.Provider value={makeAuthValue(makeNgoUser("verified"))}>
          <Routes>
            <Route
              path="/ngo/offers/:id"
              element={<OfferDetailPage ngoApi={ngoApi} />}
            />
          </Routes>
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  assert.ok(offerDetailHtml.includes("Loading offer details"));
}

export async function testVolunteersRescueDispatchOtpAndProofs(): Promise<void> {
  const rescue = makeRescue({ status: "in_transit" });
  const volunteers = [
    {
      id: "6765a1000000000000000030",
      fullName: "Asha Nair",
      phoneNumber: "+919811111111",
    },
  ];
  let directOtpBlockedInProd = false;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body =
      typeof init?.body === "string" ? JSON.parse(init.body) : undefined;

    if (method === "GET" && url.includes("/ngos/volunteers/eligible")) {
      return new Response(
        JSON.stringify({
          volunteers,
          pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "POST" && url.endsWith("/rescues")) {
      return new Response(
        JSON.stringify({ rescue: makeRescue({ volunteerId: body.volunteerId }) }),
        { status: 201, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "PATCH" && url.endsWith(`/rescues/${rescue.id}/reassign`)) {
      return new Response(
        JSON.stringify({
          error: {
            code: "REASSIGNMENT_NOT_ALLOWED",
            message: "Volunteer can only be reassigned before pickup verification.",
          },
        }),
        { status: 409, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "GET" && url.endsWith(`/rescues/${rescue.id}`)) {
      return new Response(
        JSON.stringify({
          rescue,
          listing: makeOfferView().listing,
          ngo: {
            id: rescue.ngoId,
            organizationName: "Seva Kitchen Foundation",
            addressLine: "18 Palace Road",
            city: "Vadodara",
            district: "Raopura",
            state: "Gujarat",
            postalCode: "390001",
            location: { type: "Point", coordinates: [73.2001, 22.3012] },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "GET" && url.endsWith(`/rescues/${rescue.id}/delivery-otp`)) {
      if (directOtpBlockedInProd) {
        return new Response(
          JSON.stringify({
            error: {
              code: "OTP_DIRECT_RETRIEVAL_DISABLED_IN_PRODUCTION",
              message: "Direct OTP retrieval is disabled in production.",
            },
          }),
          { status: 403, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          rescueId: rescue.id,
          otp: "739204",
          expiresAt: "2099-12-20T10:30:00.000Z",
          attemptsRemaining: 5,
          deliveryChannel: "in_app_authorized_prototype",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (
      method === "POST" &&
      url.endsWith(`/rescues/${rescue.id}/delivery-otp/regenerate`)
    ) {
      return new Response(
        JSON.stringify({
          rescueId: rescue.id,
          expiresAt: "2099-12-20T10:35:00.000Z",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "POST" && url.endsWith(`/rescues/${rescue.id}/verify-delivery`)) {
      if (body.otp !== "739204") {
        return new Response(
          JSON.stringify({
            error: {
              code: "OTP_INVALID",
              message: "Invalid delivery OTP. 4 attempts remaining.",
            },
          }),
          { status: 400, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          rescue: makeRescue({ status: "delivered" }),
          listing: { ...makeOfferView().listing, status: "collected" },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "POST" && url.endsWith("/uploads/rescue-proof-presigned-url")) {
      return new Response(
        JSON.stringify({
          uploadUrl: "https://foodrescue-private.s3.amazonaws.com/proof-put",
          objectKey: "users/sub-ngo/rescue-proofs/uuid-proof.jpg",
          expiresIn: 300,
          method: "PUT",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (url.startsWith("https://foodrescue-private.s3.amazonaws.com/")) {
      return new Response(null, { status: 200 });
    }
    if (method === "POST" && url.endsWith(`/rescues/${rescue.id}/delivery-proof`)) {
      return new Response(
        JSON.stringify({
          rescue: makeRescue({
            status: "in_transit",
            deliveryProof: {
              objectKey: body.objectKey,
              contentType: "image/jpeg",
              size: 1200,
              uploadedAt: "2026-12-20T10:15:00.000Z",
              uploadedBy: rescue.ngoUserId,
            },
          }),
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "GET" && url.endsWith(`/rescues/${rescue.id}/proof-urls`)) {
      return new Response(
        JSON.stringify({
          rescueId: rescue.id,
          pickupProof: null,
          deliveryProof: {
            objectKey: "users/sub-ngo/rescue-proofs/uuid-proof.jpg",
            contentType: "image/jpeg",
            size: 1200,
            uploadedAt: "2026-12-20T10:15:00.000Z",
            url: "https://s3.example.com/signed-proof",
            expiresIn: 300,
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response("{}", { status: 404 });
  };

  const ngoApi = createNgoApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: mockFetch,
    }),
    getAccessToken: async () => "ngo-jwt-verified",
    fetchImpl: mockFetch,
  });

  // Eligible volunteer retrieval returns safe fields without cognitoSub
  const volRes = await ngoApi.listEligibleVolunteers();
  assert.equal(volRes.volunteers.length, 1);
  assert.deepEqual(Object.keys(volRes.volunteers[0]).sort(), [
    "fullName",
    "id",
    "phoneNumber",
  ]);
  assert.equal("cognitoSub" in volRes.volunteers[0], false);

  // Assign volunteer & handle post-pickup 409 reassignment rejection
  const assigned = await ngoApi.assignVolunteer({
    offerId: rescue.offerId,
    volunteerId: volunteers[0].id,
  });
  assert.equal(assigned.rescue.status, "assigned");

  await assert.rejects(
    () =>
      ngoApi.reassignVolunteer({
        rescueId: rescue.id,
        volunteerId: volunteers[0].id,
      }),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 409 &&
      err.code === "REASSIGNMENT_NOT_ALLOWED"
  );

  // Participant rescue details & delivery OTP retrieval + prod 403 + verify delivery
  const detail = await ngoApi.getRescueDetails(rescue.id);
  assert.equal(detail.listing?.foodName, "Hot Dal & Rice Trays");
  assert.equal(detail.ngo?.organizationName, "Seva Kitchen Foundation");

  const otpRes = await ngoApi.getDeliveryOtp(rescue.id);
  assert.equal(otpRes.otp, "739204");

  directOtpBlockedInProd = true;
  await assert.rejects(
    () => ngoApi.getDeliveryOtp(rescue.id),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 403 &&
      err.code === "OTP_DIRECT_RETRIEVAL_DISABLED_IN_PRODUCTION"
  );

  const regen = await ngoApi.regenerateDeliveryOtp(rescue.id);
  assert.ok(regen.expiresAt);

  await assert.rejects(
    () => ngoApi.verifyDeliveryOtp({ rescueId: rescue.id, otp: "000000" }),
    (err: unknown) => err instanceof AuthApiError && err.status === 400
  );

  const verifiedDelivery = await ngoApi.verifyDeliveryOtp({
    rescueId: rescue.id,
    otp: "739204",
  });
  assert.equal(verifiedDelivery.rescue.status, "delivered");
  assert.equal(verifiedDelivery.listing.status, "collected");

  // Delivery proof upload via presigned S3 URL + proof download URLs
  const withProof = await ngoApi.uploadAndAttachDeliveryProof({
    rescueId: rescue.id,
    file: {
      name: "delivery.jpg",
      type: "image/jpeg",
      size: 1200,
      rawBody: new Uint8Array([1, 2, 3]),
    },
  });
  assert.ok(withProof.rescue.deliveryProof);

  const proofUrls = await ngoApi.getProofUrls(rescue.id);
  assert.equal(proofUrls.deliveryProof?.url, "https://s3.example.com/signed-proof");

  // SSR render of NgoVolunteerAssignCard & NgoRescueDispatchView
  const assignHtml = renderToStaticMarkup(
    <NgoVolunteerAssignCard
      ngoApi={ngoApi}
      offerId={rescue.offerId}
      preloadedVolunteers={volunteers}
      onAssigned={() => {}}
    />
  );
  assert.ok(assignHtml.includes("Asha Nair"));
  assert.ok(assignHtml.includes("Assign Volunteer"));

  const dispatchHtml = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/pickups"]}>
      <ThemeProvider>
        <AuthContext.Provider value={makeAuthValue(makeNgoUser("verified"))}>
          <NgoRescueDispatchView ngoApi={ngoApi} />
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  assert.ok(
    dispatchHtml.includes("NGO Rescue Dispatch &amp; Delivery Verification")
  );
}

export async function testNotificationsAuthAndErrors(): Promise<void> {
  const notifications: BackendNotification[] = [
    {
      id: "6765f6000000000000000501",
      recipientId: "6765a1000000000000000020",
      type: "food_offer_received",
      title: "New food rescue offer",
      message: "Hot Dal & Rice Trays offer requires response.",
      relatedEntityType: "food_offer",
      relatedEntityId: "6765d4000000000000000301",
      readAt: null,
      expiresAt: null,
      createdAt: "2026-12-20T10:00:00.000Z",
    },
  ];
  let unreadCount = 1;
  let unauthorizedCount = 0;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (method === "GET" && url.includes("/notifications/unread-count")) {
      return new Response(
        JSON.stringify({ success: true, data: { unreadCount } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "GET" && url.includes("/notifications")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: notifications,
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "PATCH" && url.endsWith(`/notifications/${notifications[0].id}/read`)) {
      unreadCount = 0;
      const updated = { ...notifications[0], readAt: "2026-12-20T10:05:00.000Z" };
      return new Response(
        JSON.stringify({ success: true, data: updated }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "PATCH" && url.endsWith("/notifications/read-all")) {
      unreadCount = 0;
      return new Response(
        JSON.stringify({ success: true, data: { markedCount: 1 } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed.",
          details: [{ path: "postalCode", message: "Invalid Indian PIN code" }],
        },
      }),
      { status: 400, headers: { "content-type": "application/json" } }
    );
  };

  const ngoApi = createNgoApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: mockFetch,
    }),
    getAccessToken: async () => "ngo-jwt-verified",
    fetchImpl: mockFetch,
  });

  const list = await ngoApi.listNotifications({ page: 1, limit: 10 });
  assert.equal(list.notifications.length, 1);

  const countBefore = await ngoApi.getUnreadNotificationCount();
  assert.equal(countBefore.unreadCount, 1);

  const marked = await ngoApi.markNotificationRead(notifications[0].id);
  assert.ok(marked.readAt);

  const markedAll = await ngoApi.markAllNotificationsRead();
  assert.equal(markedAll.markedCount, 1);

  const countAfter = await ngoApi.getUnreadNotificationCount();
  assert.equal(countAfter.unreadCount, 0);

  // Notification popover SSR renders Bell trigger cleanly without demo alerts
  const popoverHtml = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthValue(makeNgoUser("verified"))}>
      <MemoryRouter>
        <NgoNotificationPopover ngoApi={ngoApi} />
      </MemoryRouter>
    </AuthContext.Provider>
  );
  assert.ok(popoverHtml.includes("NGO notifications"));

  // Validation error details formatter
  await assert.rejects(
    () => ngoApi.submitForVerification(),
    (err: unknown) => {
      assert.ok(err instanceof AuthApiError);
      assert.equal(err.status, 400);
      assert.ok(
        formatBackendApiError(err).includes("postalCode: Invalid Indian PIN code")
      );
      return true;
    }
  );

  // 401 & 403 unauthorized / forbidden handling
  const unauthClient = createNgoApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            error: { code: "NGO_NOT_VERIFIED", message: "Verified NGO required" },
          }),
          { status: 403, headers: { "content-type": "application/json" } }
        ),
    }),
    getAccessToken: async () => null,
    onUnauthorized: () => {
      unauthorizedCount += 1;
    },
  });

  await assert.rejects(
    () => unauthClient.listOffers(),
    (err: unknown) => err instanceof AuthApiError && err.status === 401
  );
  assert.equal(unauthorizedCount, 1);
}

export async function testSharedPickupsRouteGuardBehavior(): Promise<void> {
  const renderSharedPickupsRoute = (
    user: AuthenticatedUserProfile
  ): string =>
    renderToStaticMarkup(
      <ThemeProvider>
        <AuthContext.Provider value={makeAuthValue(user)}>
          <DemoStoreProvider>
            <MemoryRouter initialEntries={["/pickups"]}>
              <Routes>
                <Route element={<RequireAuth />}>
                  <Route
                    element={
                      <RequireRole
                        allowedRoles={["donor", "ngo", "volunteer", "admin"]}
                      />
                    }
                  >
                    <Route element={<RequireVerifiedNgo />}>
                      <Route
                        path="/pickups"
                        element={<PickupDispatchPage />}
                      />
                    </Route>
                  </Route>
                </Route>
              </Routes>
            </MemoryRouter>
          </DemoStoreProvider>
        </AuthContext.Provider>
      </ThemeProvider>
    );

  // Verified NGO receives the backend NGO dispatch view
  const verifiedNgoHtml = renderSharedPickupsRoute(makeNgoUser("verified"));
  assert.ok(
    verifiedNgoHtml.includes(
      "NGO Rescue Dispatch &amp; Delivery Verification"
    )
  );
  assert.equal(
    verifiedNgoHtml.includes("Verified NGO Status Required"),
    false
  );

  // Pending / Rejected NGOs are blocked by RequireVerifiedNgo
  const pendingNgoHtml = renderSharedPickupsRoute(makeNgoUser("pending"));
  assert.ok(pendingNgoHtml.includes("Verified NGO Status Required"));
  assert.equal(
    pendingNgoHtml.includes("NGO Rescue Dispatch &amp; Delivery Verification"),
    false
  );

  const rejectedNgoHtml = renderSharedPickupsRoute(makeNgoUser("rejected"));
  assert.ok(rejectedNgoHtml.includes("Verified NGO Status Required"));

  // Authenticated volunteer passes /pickups without NGO verification block and receives the real volunteer view
  const volunteerUser: AuthenticatedUserProfile = {
    ...makeNgoUser("not_applicable"),
    id: "6765a1000000000000000099",
    role: "volunteer",
    fullName: "Asha Volunteer",
    ngoVerificationStatus: "not_applicable",
  };
  const volunteerHtml = renderSharedPickupsRoute(volunteerUser);
  assert.equal(volunteerHtml.includes("Verified NGO Status Required"), false);
  assert.ok(volunteerHtml.includes("Volunteer Rescue Hub"));
  assert.equal(
    volunteerHtml.includes("Escalation &amp; Pickup Dispatch"),
    false
  );
  assert.equal(
    volunteerHtml.includes("Open Volunteer OTP Portal"),
    false
  );
}
