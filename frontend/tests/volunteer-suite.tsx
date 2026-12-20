import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/app/layouts/AppLayout";
import {
  RequireRole,
  RequireVerifiedNgo,
} from "@/components/auth/RouteGuards";
import {
  NgoNotificationPopover,
  NotificationCenterPopover,
  VolunteerNotificationPopover,
  resolveNgoNotificationRoute,
  resolveVolunteerNotificationRoute,
} from "@/components/common/NotificationCenterPopover";
import {
  VolunteerRescueConsole,
  canAttachProofsForRescue,
  canVerifyPickupOtpForRescue,
  validateRescueProofFile,
} from "@/components/pickup/VolunteerRescueConsole";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthContext, type AuthContextValue } from "@/context/AuthContext";
import { DemoStoreProvider } from "@/context/DemoStoreContext";
import { PickupDispatchPage } from "@/pages/pickup/PickupDispatchPage";
import {
  VolunteerPortalPage,
  computeVolunteerPageCounts,
} from "@/pages/volunteer/VolunteerPortalPage";
import { AuthApiError, createAuthApiClient } from "@/services/auth-api";
import { createNotificationApiClient } from "@/services/notifications-api";
import {
  createVolunteerApiClient,
  formatVolunteerApiError,
} from "@/services/volunteer-api";
import type { AuthenticatedUserProfile } from "@/types/auth";
import type {
  BackendNotification,
  BackendPublicFoodRescue,
} from "@/types/volunteer";

function makeVolunteerUser(): AuthenticatedUserProfile {
  return {
    id: "6765a1000000000000000030",
    cognitoSub: "cognito-volunteer-sub-1",
    email: "asha@foodrescue.test",
    fullName: "Asha Nair",
    phoneNumber: "+919811111111",
    role: "volunteer",
    accountStatus: "active",
    ngoVerificationStatus: "not_applicable",
    createdAt: "2026-12-20T00:00:00.000Z",
    updatedAt: "2026-12-20T00:00:00.000Z",
  };
}

function makeAuthValue(
  user: AuthenticatedUserProfile = makeVolunteerUser(),
  accessToken: string | null = "vol-jwt-token"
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
      destination: "a***@foodrescue.test",
    }),
    confirmRegistration: async () => {},
    resendVerificationCode: async () => "a***@foodrescue.test",
    signOut: async () => {},
    refreshSession: async () => user,
    getAccessToken: async () => accessToken,
    clearAuthError: () => {},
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
    auditTrail: [],
    createdAt: "2026-12-20T10:10:00.000Z",
    updatedAt: "2026-12-20T10:10:00.000Z",
    ...overrides,
  };
}

export async function testSharedNotificationClientAndPopovers(): Promise<void> {
  const notifications: BackendNotification[] = [
    {
      id: "6765f6000000000000000601",
      recipientId: "6765a1000000000000000030",
      type: "rescue_assigned",
      title: "New rescue assignment",
      message: "You were assigned to collect Hot Dal & Rice Trays.",
      relatedEntityType: "food_rescue",
      relatedEntityId: "6765e5000000000000000401",
      readAt: null,
      expiresAt: null,
      createdAt: "2026-12-20T10:12:00.000Z",
    },
  ];
  let unreadCount = 1;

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
    if (
      method === "PATCH" &&
      url.endsWith(`/notifications/${notifications[0].id}/read`)
    ) {
      unreadCount = 0;
      return new Response(
        JSON.stringify({
          success: true,
          data: { ...notifications[0], readAt: "2026-12-20T10:15:00.000Z" },
        }),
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
    return new Response("{}", { status: 404 });
  };

  const client = createNotificationApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: mockFetch,
    }),
    getAccessToken: async () => "vol-jwt-token",
  });

  const list = await client.listNotifications({
    page: 1,
    limit: 10,
    unreadOnly: true,
  });
  assert.equal(list.notifications.length, 1);
  assert.equal((await client.getUnreadNotificationCount()).unreadCount, 1);
  assert.ok((await client.markNotificationRead(notifications[0].id)).readAt);
  assert.equal((await client.markAllNotificationsRead()).markedCount, 1);
  assert.equal((await client.getUnreadNotificationCount()).unreadCount, 0);

  // Route resolvers preserve role-specific targets
  assert.equal(resolveNgoNotificationRoute(notifications[0]), "/pickups");
  assert.equal(
    resolveNgoNotificationRoute({
      ...notifications[0],
      relatedEntityType: "food_offer",
      relatedEntityId: "offer-1",
    }),
    "/ngo/offers/offer-1"
  );
  assert.equal(
    resolveVolunteerNotificationRoute(notifications[0]),
    "/volunteer"
  );

  // Popover wrappers render distinct accessible labels
  const ngoHtml = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthValue()}>
      <MemoryRouter>
        <NgoNotificationPopover />
      </MemoryRouter>
    </AuthContext.Provider>
  );
  assert.ok(ngoHtml.includes("NGO notifications"));

  const volHtml = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthValue()}>
      <MemoryRouter>
        <VolunteerNotificationPopover volunteerApi={client} />
      </MemoryRouter>
    </AuthContext.Provider>
  );
  assert.ok(volHtml.includes("Volunteer notifications"));

  const genericHtml = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthValue()}>
      <MemoryRouter>
        <NotificationCenterPopover notificationApi={client} />
      </MemoryRouter>
    </AuthContext.Provider>
  );
  assert.ok(genericHtml.includes("Notifications"));
}

export async function testVolunteerApiClientOperationsAndBoundaries(): Promise<void> {
  const rescue = makeRescue();
  const requests: Array<{ method: string; url: string; body?: unknown }> = [];
  let s3ShouldFail = false;
  let unauthorizedCalls = 0;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body =
      typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    requests.push({ method, url, body });

    if (method === "GET" && url.includes("/rescues/volunteer")) {
      return new Response(
        JSON.stringify({
          rescues: [rescue],
          pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "GET" && url.endsWith(`/rescues/${rescue.id}`)) {
      return new Response(
        JSON.stringify({
          rescue,
          listing: {
            id: rescue.listingId,
            foodName: "Hot Dal & Rice Trays",
            description: "Sealed stainless trays",
            category: "cooked_meal",
            quantity: 80,
            quantityUnit: "plates",
            foodType: "vegetarian",
            preparedAt: "2026-12-20T09:30:00.000Z",
            safeUntil: "2099-12-20T15:00:00.000Z",
            pickupAddress: "Alkapuri Road, Vadodara",
            location: { type: "Point", coordinates: [73.1812, 22.3072] },
            status: "reserved",
          },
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
    if (method === "POST" && url.endsWith(`/rescues/${rescue.id}/verify-pickup`)) {
      if (body.otp !== "482916") {
        return new Response(
          JSON.stringify({
            error: {
              code: "OTP_MAX_ATTEMPTS_EXCEEDED",
              message: "Maximum OTP verification attempts exceeded.",
            },
          }),
          { status: 429, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ rescue: makeRescue({ status: "in_transit" }) }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (
      method === "POST" &&
      url.endsWith("/uploads/rescue-proof-presigned-url")
    ) {
      return new Response(
        JSON.stringify({
          uploadUrl: "https://foodrescue-private.s3.amazonaws.com/vol-proof",
          objectKey: "users/sub-vol/rescue-proofs/uuid-proof.jpg",
          expiresIn: 300,
          method: "PUT",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (url.startsWith("https://foodrescue-private.s3.amazonaws.com/")) {
      return s3ShouldFail
        ? new Response("Forbidden", { status: 403 })
        : new Response(null, { status: 200 });
    }
    if (method === "POST" && url.endsWith(`/rescues/${rescue.id}/pickup-proof`)) {
      return new Response(
        JSON.stringify({
          rescue: makeRescue({
            pickupProof: {
              objectKey: body.objectKey,
              contentType: "image/jpeg",
              size: 1024,
              uploadedAt: "2026-12-20T10:15:00.000Z",
              uploadedBy: rescue.volunteerId,
            },
          }),
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (
      method === "POST" &&
      url.endsWith(`/rescues/${rescue.id}/delivery-proof`)
    ) {
      return new Response(
        JSON.stringify({
          rescue: makeRescue({
            status: "in_transit",
            deliveryProof: {
              objectKey: body.objectKey,
              contentType: "image/jpeg",
              size: 2048,
              uploadedAt: "2026-12-20T10:30:00.000Z",
              uploadedBy: rescue.volunteerId,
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
          pickupProof: {
            objectKey: "users/sub-vol/rescue-proofs/uuid-proof.jpg",
            contentType: "image/jpeg",
            size: 1024,
            uploadedAt: "2026-12-20T10:15:00.000Z",
            url: "https://s3.example.com/signed-pickup-proof",
            expiresIn: 300,
          },
          deliveryProof: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response("{}", { status: 404 });
  };

  const volunteerApi = createVolunteerApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: mockFetch,
    }),
    getAccessToken: async () => "vol-jwt-token",
    fetchImpl: mockFetch,
  });

  // Volunteer rescue list + query serialization
  const listed = await volunteerApi.listVolunteerRescues({
    status: "assigned",
    page: 1,
    limit: 10,
  });
  assert.equal(listed.rescues.length, 1);
  assert.ok(
    requests[0].url.endsWith("/rescues/volunteer?page=1&limit=10&status=assigned")
  );

  // Participant details
  const details = await volunteerApi.getRescueDetails(rescue.id);
  assert.equal(details.listing?.foodName, "Hot Dal & Rice Trays");
  assert.equal(details.ngo?.organizationName, "Seva Kitchen Foundation");

  // Pickup OTP verification & error formatting
  await assert.rejects(
    () => volunteerApi.verifyPickupOtp({ rescueId: rescue.id, otp: "000000" }),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 429 &&
      formatVolunteerApiError(err).includes("Maximum OTP verification attempts")
  );

  const verified = await volunteerApi.verifyPickupOtp({
    rescueId: rescue.id,
    otp: "482916",
  });
  assert.equal(verified.rescue.status, "in_transit");

  // Pickup proof upload & Delivery proof upload + proof download URLs
  const stages: string[] = [];
  const pickupAttached = await volunteerApi.uploadAndAttachPickupProof({
    rescueId: rescue.id,
    file: {
      name: "pickup.jpg",
      type: "image/jpeg",
      size: 1024,
      rawBody: new Uint8Array([1, 2, 3]),
    },
    onStageChange: (s) => stages.push(s),
  });
  assert.ok(pickupAttached.rescue.pickupProof);
  assert.deepEqual(stages, ["requesting_url", "uploading", "uploaded"]);

  const deliveryAttached = await volunteerApi.uploadAndAttachDeliveryProof({
    rescueId: rescue.id,
    file: {
      name: "dropoff.jpg",
      type: "image/jpeg",
      size: 2048,
      rawBody: new Uint8Array([4, 5, 6]),
    },
  });
  assert.ok(deliveryAttached.rescue.deliveryProof);

  const urls = await volunteerApi.getProofUrls(rescue.id);
  assert.equal(
    urls.pickupProof?.url,
    "https://s3.example.com/signed-pickup-proof"
  );

  // Failed S3 upload must NOT call /pickup-proof or /delivery-proof
  s3ShouldFail = true;
  const reqCountBeforeFail = requests.length;
  await assert.rejects(
    () =>
      volunteerApi.uploadAndAttachPickupProof({
        rescueId: rescue.id,
        file: {
          name: "bad.jpg",
          type: "image/jpeg",
          size: 512,
          rawBody: new Uint8Array([1]),
        },
      }),
    (err: unknown) =>
      err instanceof AuthApiError && err.code === "S3_UPLOAD_FAILED"
  );
  const attachCallsAfterFail = requests
    .slice(reqCountBeforeFail)
    .filter((r) => r.url.endsWith("/pickup-proof"));
  assert.equal(attachCallsAfterFail.length, 0);

  // Missing token invokes onUnauthorized & prevents API request
  const unauthClient = createVolunteerApiClient({
    getAccessToken: async () => null,
    onUnauthorized: () => {
      unauthorizedCalls += 1;
    },
  });
  await assert.rejects(
    () => unauthClient.listVolunteerRescues(),
    (err: unknown) => err instanceof AuthApiError && err.status === 401
  );
  assert.equal(unauthorizedCalls, 1);

  // Volunteer client intentionally omits NGO-only/Donor-only OTP retrieval & delivery verification
  assert.equal("getPickupOtp" in volunteerApi, false);
  assert.equal("getDeliveryOtp" in volunteerApi, false);
  assert.equal("verifyDeliveryOtp" in volunteerApi, false);
  assert.equal("cancelRescue" in volunteerApi, false);
}

export async function testSubphase72VolunteerRescueConsoleAndLifecycle(): Promise<void> {
  const volunteerApi = createVolunteerApiClient({
    getAccessToken: async () => "vol-jwt-token",
  });

  // 1. File validation (JPEG/PNG/WebP allowed up to 5 MB; SVG/bad ext/>5 MB rejected)
  assert.equal(
    validateRescueProofFile({
      name: "handoff.webp",
      type: "image/webp",
      size: 1024,
    }),
    null
  );
  assert.ok(
    validateRescueProofFile({
      name: "vector.svg",
      type: "image/svg+xml",
      size: 500,
    }) !== null
  );
  assert.ok(
    validateRescueProofFile({
      name: "oversized.png",
      type: "image/png",
      size: 6 * 1024 * 1024,
    }) !== null
  );

  const baseListing = {
    id: "6765b2000000000000000101",
    foodName: "Hot Dal & Rice Trays",
    description: "Sealed stainless gastro pans",
    category: "cooked_meal" as const,
    quantity: 80,
    quantityUnit: "plates" as const,
    foodType: "vegetarian" as const,
    preparedAt: "2026-12-20T09:30:00.000Z",
    safeUntil: "2099-12-20T15:00:00.000Z",
    pickupAddress: "Alkapuri Road, Vadodara",
    location: { type: "Point" as const, coordinates: [73.1812, 22.3072] as [number, number] },
    status: "reserved" as const,
  };
  const baseNgo = {
    id: "6765c3000000000000000201",
    organizationName: "Seva Kitchen Foundation",
    addressLine: "18 Palace Road",
    city: "Vadodara",
    district: "Raopura",
    state: "Gujarat",
    postalCode: "390001",
    location: { type: "Point" as const, coordinates: [73.2001, 22.3012] as [number, number] },
  };

  // 2. Lifecycle helper predicates
  const assignedRescue = makeRescue({
    status: "assigned",
    pickupProof: {
      objectKey: "users/sub-vol/rescue-proofs/secret-pickup-key.jpg",
      contentType: "image/jpeg",
      size: 2048,
      uploadedAt: "2026-12-20T10:12:00.000Z",
      uploadedBy: "6765a1000000000000000030",
    },
    auditTrail: [
      {
        eventType: "rescue_assigned",
        actorId: "6765a1000000000000000020",
        timestamp: "2026-12-20T10:10:00.000Z",
      },
    ],
  });
  const inTransitRescue = makeRescue({
    status: "in_transit",
    pickupOtpStatus: {
      generated: true,
      expiresAt: "2099-12-20T10:20:00.000Z",
      verifiedAt: "2026-12-20T10:14:00.000Z",
      attempts: 1,
      maxAttempts: 5,
    },
  });
  const deliveredRescue = makeRescue({
    status: "delivered",
    pickupOtpStatus: {
      generated: true,
      expiresAt: "2099-12-20T10:20:00.000Z",
      verifiedAt: "2026-12-20T10:14:00.000Z",
      attempts: 1,
      maxAttempts: 5,
    },
    deliveryOtpStatus: {
      generated: true,
      expiresAt: "2099-12-20T10:20:00.000Z",
      verifiedAt: "2026-12-20T10:35:00.000Z",
      attempts: 1,
      maxAttempts: 5,
    },
  });
  const cancelledRescue = makeRescue({
    status: "cancelled",
    cancelledAt: "2026-12-20T10:18:00.000Z",
    cancelledBy: "6765a1000000000000000020",
    cancellationReason: "Donor kitchen closed unexpectedly",
  });

  assert.equal(canVerifyPickupOtpForRescue(assignedRescue), true);
  assert.equal(canVerifyPickupOtpForRescue(inTransitRescue), false);
  assert.equal(canVerifyPickupOtpForRescue(deliveredRescue), false);
  assert.equal(canVerifyPickupOtpForRescue(cancelledRescue), false);

  assert.equal(canAttachProofsForRescue(assignedRescue), true);
  assert.equal(canAttachProofsForRescue(inTransitRescue), true);
  assert.equal(canAttachProofsForRescue(deliveredRescue), false);
  assert.equal(canAttachProofsForRescue(cancelledRescue), false);

  // 3. Assigned state renders real listing/NGO info, Pickup OTP input, proof preview, zero OTP secrets, zero delivery OTP input, zero raw objectKeys
  const assignedHtml = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthValue()}>
      <VolunteerRescueConsole
        details={{
          rescue: assignedRescue,
          listing: baseListing,
          ngo: baseNgo,
        }}
        proofUrls={{
          rescueId: assignedRescue.id,
          pickupProof: {
            objectKey: "users/sub-vol/rescue-proofs/secret-pickup-key.jpg",
            contentType: "image/jpeg",
            size: 2048,
            uploadedAt: "2026-12-20T10:12:00.000Z",
            url: "https://s3.example.com/signed-pickup",
            expiresIn: 300,
          },
          deliveryProof: null,
        }}
        volunteerApi={volunteerApi}
        onRefreshDetails={() => {}}
      />
    </AuthContext.Provider>
  );

  assert.ok(assignedHtml.includes("Hot Dal &amp; Rice Trays"));
  assert.ok(assignedHtml.includes("Seva Kitchen Foundation"));
  assert.ok(assignedHtml.includes("Alkapuri Road, Vadodara"));
  assert.ok(assignedHtml.includes("Enter 6-digit donor Pickup OTP"));
  assert.ok(assignedHtml.includes("Verify Pickup OTP"));
  assert.ok(assignedHtml.includes("Refresh proof links"));
  assert.ok(assignedHtml.includes("Upload pickup proof photograph"));
  assert.ok(assignedHtml.includes("https://s3.example.com/signed-pickup"));
  assert.ok(assignedHtml.includes("Rescue audit history"));
  assert.ok(assignedHtml.includes("rescue assigned"));

  // Security & no-demo assertions
  assert.equal(assignedHtml.includes("482916"), false);
  assert.equal(assignedHtml.includes("915402"), false);
  assert.equal(assignedHtml.includes("Auto-fill"), false);
  assert.equal(assignedHtml.includes("6-digit NGO delivery OTP"), false);
  assert.equal(assignedHtml.includes("Complete Delivery"), false);
  assert.equal(assignedHtml.includes("secret-pickup-key.jpg"), false);
  assert.equal(assignedHtml.includes("demo-ngo-handoff.jpg"), false);

  // 4. In-transit state hides pickup OTP input and shows read-only delivery handoff instructions
  const inTransitHtml = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthValue()}>
      <VolunteerRescueConsole
        details={{
          rescue: inTransitRescue,
          listing: baseListing,
          ngo: baseNgo,
        }}
        volunteerApi={volunteerApi}
      />
    </AuthContext.Provider>
  );
  assert.ok(inTransitHtml.includes("Ready for NGO delivery handoff"));
  assert.equal(inTransitHtml.includes("Verify Pickup OTP"), false);
  assert.ok(inTransitHtml.includes("Upload delivery proof photograph"));

  // 5. Delivered & Cancelled states lock proof uploads and display status/cancellation reason cleanly
  const deliveredHtml = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthValue()}>
      <VolunteerRescueConsole
        details={{
          rescue: deliveredRescue,
          listing: { ...baseListing, status: "collected" },
          ngo: baseNgo,
        }}
        volunteerApi={volunteerApi}
      />
    </AuthContext.Provider>
  );
  assert.ok(deliveredHtml.includes("Delivery verified by receiving NGO"));
  assert.ok(deliveredHtml.includes("Uploads locked (delivered)"));
  assert.equal(deliveredHtml.includes("Upload pickup proof photograph"), false);
  assert.equal(deliveredHtml.includes("Upload delivery proof photograph"), false);

  const cancelledHtml = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthValue()}>
      <VolunteerRescueConsole
        details={{
          rescue: cancelledRescue,
          listing: { ...baseListing, status: "cancelled" },
          ngo: baseNgo,
        }}
        volunteerApi={volunteerApi}
      />
    </AuthContext.Provider>
  );
  assert.ok(cancelledHtml.includes("Donor kitchen closed unexpectedly"));
  assert.ok(cancelledHtml.includes("Uploads locked (cancelled)"));
  assert.equal(cancelledHtml.includes("Verify Pickup OTP"), false);
  assert.equal(cancelledHtml.includes("Upload pickup proof photograph"), false);
}

function makeUserForRole(
  role: AuthenticatedUserProfile["role"],
  ngoVerificationStatus: AuthenticatedUserProfile["ngoVerificationStatus"] = "not_applicable"
): AuthenticatedUserProfile {
  return {
    ...makeVolunteerUser(),
    id: `6765a100000000000000010${role.length}`,
    role,
    fullName: `${role.toUpperCase()} User`,
    email: `${role}@foodrescue.test`,
    ngoVerificationStatus,
  };
}

export async function testSubphase73VolunteerDashboardRoutingAndNotifications() {
  // 1. Verify VolunteerPortalPage source has zero DemoStoreContext or mock workflow dependencies
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const volunteerPortalSource = readFileSync(
    path.resolve(currentDir, "../src/pages/volunteer/VolunteerPortalPage.tsx"),
    "utf8"
  );
  assert.equal(volunteerPortalSource.includes("DemoStoreContext"), false);
  assert.equal(volunteerPortalSource.includes("useFoodRescueStore"), false);
  assert.equal(volunteerPortalSource.includes("claimPickup"), false);
  assert.equal(volunteerPortalSource.includes("OtpVerificationConsole"), false);
  assert.equal(volunteerPortalSource.includes("PickupRouteCard"), false);
  assert.ok(volunteerPortalSource.includes("useVolunteerApi"));
  assert.ok(volunteerPortalSource.includes("VolunteerRescueConsole"));

  // 2. Verify VolunteerPortalPage renders cleanly WITHOUT DemoStoreProvider
  const apiClient = createVolunteerApiClient({
    getAccessToken: async () => "vol-token",
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://api.local",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            rescues: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        ),
    }),
  });

  const portalHtml = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/volunteer"]}>
      <AuthContext.Provider value={makeAuthValue()}>
        <VolunteerPortalPage volunteerApi={apiClient} />
      </AuthContext.Provider>
    </MemoryRouter>
  );

  assert.ok(portalHtml.includes("Volunteer Rescue Hub"));
  assert.ok(portalHtml.includes("Assigned rescues total"));
  assert.ok(portalHtml.includes("Total across all pages"));
  assert.ok(portalHtml.includes("Assigned (this page)"));
  assert.ok(portalHtml.includes("In transit (this page)"));
  assert.ok(portalHtml.includes("Delivered (this page)"));
  assert.ok(portalHtml.includes("Cancelled (this page)"));
  assert.ok(portalHtml.includes(">All<"));
  assert.ok(portalHtml.includes(">Assigned<"));
  assert.ok(portalHtml.includes(">In Transit<"));
  assert.ok(portalHtml.includes(">Delivered<"));
  assert.ok(portalHtml.includes(">Cancelled<"));
  assert.equal(portalHtml.includes("claimPickup"), false);
  assert.equal(portalHtml.includes("Prototype OTP"), false);
  assert.equal(portalHtml.includes("Reset demo data"), false);

  // 3. Verify page-scoped status counting & API query filters/pagination
  const pageCounts = computeVolunteerPageCounts([
    makeRescue({ id: "r1", status: "assigned" }),
    makeRescue({ id: "r2", status: "in_transit" }),
    makeRescue({ id: "r3", status: "in_transit" }),
    makeRescue({ id: "r4", status: "delivered" }),
    makeRescue({ id: "r5", status: "cancelled" }),
  ]);
  assert.deepEqual(pageCounts, {
    assigned: 1,
    inTransit: 2,
    delivered: 1,
    cancelled: 1,
  });

  const capturedUrls: string[] = [];
  const pagedApi = createVolunteerApiClient({
    getAccessToken: async () => "vol-token",
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://api.local/api/v1",
      fetchImpl: async (input) => {
        capturedUrls.push(String(input));
        return new Response(
          JSON.stringify({
            rescues: [makeRescue({ id: "r-page-2", status: "in_transit" })],
            pagination: { page: 2, limit: 10, total: 14, totalPages: 2 },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      },
    }),
  });

  const pagedResult = await pagedApi.listVolunteerRescues({
    page: 2,
    limit: 10,
    status: "in_transit",
  });
  assert.equal(
    capturedUrls[0],
    "http://api.local/api/v1/rescues/volunteer?page=2&limit=10&status=in_transit"
  );
  assert.equal(pagedResult.pagination.total, 14);
  assert.equal(pagedResult.rescues.length, 1);

  // 4. Verify role-based routing across /volunteer and /pickups
  const renderAppRoute = (
    user: AuthenticatedUserProfile,
    routePath: "/volunteer" | "/pickups",
    withDemoStore: boolean
  ) => {
    const routesTree = (
      <ThemeProvider>
        <AuthContext.Provider value={makeAuthValue(user)}>
          <MemoryRouter initialEntries={[routePath]}>
            <Routes>
              <Route element={<RequireRole allowedRoles={["volunteer"]} />}>
                <Route
                  path="/volunteer"
                  element={<VolunteerPortalPage volunteerApi={apiClient} />}
                />
              </Route>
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
                    element={<PickupDispatchPage volunteerApi={apiClient} />}
                  />
                </Route>
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>
    );

    return renderToStaticMarkup(
      withDemoStore ? (
        <DemoStoreProvider>{routesTree}</DemoStoreProvider>
      ) : (
        routesTree
      )
    );
  };

  // Volunteer on /volunteer and /pickups works WITHOUT DemoStoreProvider and never sees legacy dispatch
  const volunteerOnVolunteer = renderAppRoute(
    makeUserForRole("volunteer"),
    "/volunteer",
    false
  );
  assert.ok(volunteerOnVolunteer.includes("Volunteer Rescue Hub"));
  assert.equal(volunteerOnVolunteer.includes("Access Restricted"), false);

  const volunteerOnPickups = renderAppRoute(
    makeUserForRole("volunteer"),
    "/pickups",
    false
  );
  assert.ok(volunteerOnPickups.includes("Volunteer Rescue Hub"));
  assert.equal(
    volunteerOnPickups.includes("Verified NGO Status Required"),
    false
  );
  assert.equal(
    volunteerOnPickups.includes("Escalation &amp; Pickup Dispatch"),
    false
  );
  assert.equal(
    volunteerOnPickups.includes("Open Volunteer OTP Portal"),
    false
  );
  assert.equal(
    volunteerOnPickups.includes("NGO Rescue Dispatch &amp; Delivery Verification"),
    false
  );

  // Non-volunteers cannot access /volunteer
  for (const role of ["donor", "ngo", "admin"] as const) {
    const restrictedHtml = renderAppRoute(
      makeUserForRole(role, role === "ngo" ? "verified" : "not_applicable"),
      "/volunteer",
      true
    );
    assert.ok(restrictedHtml.includes("Access Restricted"));
  }

  // Verified NGO on /pickups receives NGO dispatch; Donor & Admin still retain legacy view until Phase 8
  const verifiedNgoOnPickups = renderAppRoute(
    makeUserForRole("ngo", "verified"),
    "/pickups",
    false
  );
  assert.ok(
    verifiedNgoOnPickups.includes(
      "NGO Rescue Dispatch &amp; Delivery Verification"
    )
  );

  const donorOnPickups = renderAppRoute(
    makeUserForRole("donor"),
    "/pickups",
    true
  );
  assert.ok(donorOnPickups.includes("Escalation &amp; Pickup Dispatch"));

  const adminOnPickups = renderAppRoute(
    makeUserForRole("admin"),
    "/pickups",
    true
  );
  assert.ok(adminOnPickups.includes("Escalation &amp; Pickup Dispatch"));

  // 5. Verify AppLayout integrates VolunteerNotificationPopover and hides demo controls for volunteer
  const renderLayout = (user: AuthenticatedUserProfile) =>
    renderToStaticMarkup(
      <ThemeProvider>
        <AuthContext.Provider value={makeAuthValue(user)}>
          <DemoStoreProvider>
            <MemoryRouter initialEntries={["/volunteer"]}>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route
                    path="/volunteer"
                    element={<div>Volunteer Outlet</div>}
                  />
                </Route>
              </Routes>
            </MemoryRouter>
          </DemoStoreProvider>
        </AuthContext.Provider>
      </ThemeProvider>
    );

  const volunteerLayoutHtml = renderLayout(makeUserForRole("volunteer"));
  assert.ok(volunteerLayoutHtml.includes("Volunteer notifications"));
  assert.equal(volunteerLayoutHtml.includes("NGO notifications"), false);
  assert.equal(volunteerLayoutHtml.includes("Reset demo data"), false);
  assert.equal(volunteerLayoutHtml.includes("Active rescue alerts"), false);
  assert.ok(volunteerLayoutHtml.includes('href="/volunteer"'));

  // NGO notification popover behavior stays unchanged
  const ngoLayoutHtml = renderLayout(makeUserForRole("ngo", "verified"));
  assert.ok(ngoLayoutHtml.includes("NGO notifications"));
  assert.equal(ngoLayoutHtml.includes("Volunteer notifications"), false);
  assert.equal(ngoLayoutHtml.includes("Reset demo data"), false);

  // Admin retains demo reset until Phase 8
  const adminLayoutHtml = renderLayout(makeUserForRole("admin"));
  assert.ok(adminLayoutHtml.includes("Reset demo data"));
  assert.ok(adminLayoutHtml.includes("Active rescue alerts"));

  // Volunteer notification links always resolve to /volunteer
  assert.equal(
    resolveVolunteerNotificationRoute({
      id: "n1",
      recipientId: "u1",
      type: "rescue_assigned",
      title: "Rescue assigned",
      message: "Go to donor pickup.",
      relatedEntityType: "rescue",
      relatedEntityId: "rescue-1",
      readAt: null,
      createdAt: "2026-12-20T10:00:00.000Z",
    }),
    "/volunteer"
  );
}

export async function testSubphase74SecurityAndAuthorizationBoundaries(): Promise<void> {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const consoleSource = readFileSync(
    path.resolve(
      currentDir,
      "../src/components/pickup/VolunteerRescueConsole.tsx"
    ),
    "utf8"
  );
  const volunteerApiSource = readFileSync(
    path.resolve(currentDir, "../src/services/volunteer-api.ts"),
    "utf8"
  );

  // 1. Source-level guarantee: no demo OTPs, delivery OTP submission, self-assignment, cancellation, or DemoStoreContext
  assert.equal(consoleSource.includes("DemoStoreContext"), false);
  assert.equal(consoleSource.includes("verify-delivery"), false);
  assert.equal(consoleSource.includes("delivery-otp"), false);
  assert.equal(consoleSource.includes("pickup-otp"), false);
  assert.equal(volunteerApiSource.includes("delivery-otp"), false);
  assert.equal(volunteerApiSource.includes("pickup-otp"), false);
  assert.equal(volunteerApiSource.includes("verify-delivery"), false);
  assert.equal(volunteerApiSource.includes("/cancel"), false);

  // 2. Client API rejects non-participant access (404) & completed/cancelled proof attachment (409)
  const restrictedMockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";

    if (url.includes("/rescues/non-participant-rescue")) {
      return new Response(
        JSON.stringify({
          error: {
            code: "RESCUE_NOT_FOUND",
            message: "Rescue not found.",
          },
        }),
        { status: 404, headers: { "content-type": "application/json" } }
      );
    }

    if (
      method === "POST" &&
      url.endsWith("/uploads/rescue-proof-presigned-url")
    ) {
      return new Response(
        JSON.stringify({
          uploadUrl: "https://foodrescue-private.s3.amazonaws.com/proof-obj",
          objectKey: "users/sub-vol/rescue-proofs/final-proof.webp",
          expiresIn: 300,
          method: "PUT",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    if (url.startsWith("https://foodrescue-private.s3.amazonaws.com/")) {
      return new Response(null, { status: 200 });
    }

    if (
      method === "POST" &&
      url.endsWith("/rescues/delivered-rescue/delivery-proof")
    ) {
      return new Response(
        JSON.stringify({
          error: {
            code: "INVALID_RESCUE_TRANSITION",
            message:
              "Cannot attach delivery proof after delivery or cancellation.",
          },
        }),
        { status: 409, headers: { "content-type": "application/json" } }
      );
    }

    return new Response("{}", { status: 404 });
  };

  const volunteerApi = createVolunteerApiClient({
    getAccessToken: async () => "vol-jwt-token",
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://api.local/api/v1",
      fetchImpl: restrictedMockFetch,
    }),
    fetchImpl: restrictedMockFetch,
  });

  // Verify prohibited NGO/Donor operations do not exist on VolunteerApiClient
  for (const forbiddenMethod of [
    "assignVolunteer",
    "reassignVolunteer",
    "getPickupOtp",
    "regeneratePickupOtp",
    "getDeliveryOtp",
    "regenerateDeliveryOtp",
    "verifyDeliveryOtp",
    "cancelRescue",
  ]) {
    assert.equal(forbiddenMethod in volunteerApi, false);
  }

  // Non-participant lookup and proof URL requests reject with 404
  await assert.rejects(
    () => volunteerApi.getRescueDetails("non-participant-rescue"),
    (err: unknown) => err instanceof AuthApiError && err.status === 404
  );
  await assert.rejects(
    () => volunteerApi.getProofUrls("non-participant-rescue"),
    (err: unknown) => err instanceof AuthApiError && err.status === 404
  );

  // Delivered/cancelled rescue rejects proof attachment cleanly with 409
  await assert.rejects(
    () =>
      volunteerApi.uploadAndAttachDeliveryProof({
        rescueId: "delivered-rescue",
        file: {
          name: "late-proof.webp",
          type: "image/webp",
          size: 1024,
          rawBody: new Uint8Array([1, 2]),
        },
      }),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 409 &&
      err.code === "INVALID_RESCUE_TRANSITION"
  );
}
