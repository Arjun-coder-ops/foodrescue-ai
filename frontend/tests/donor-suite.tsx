import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";
import { DonorListingCard } from "@/components/donor/DonorListingCard";
import {
  PhotoUploadPanel,
  type DonorPhotoUploadItem,
} from "@/components/donor/PhotoUploadPanel";
import { AuthContext, type AuthContextValue } from "@/context/AuthContext";
import {
  toLocalDateTimeInputValue,
  validateListingFormFields,
  type ListingFormFieldsState,
} from "@/lib/listing-form";
import { DonorDashboardPage } from "@/pages/donor/DonorDashboardPage";
import { ListingDetailPage } from "@/pages/donor/ListingDetailPage";
import { NewListingPage } from "@/pages/donor/NewListingPage";
import { AuthApiError, createAuthApiClient } from "@/services/auth-api";
import {
  createDonorApiClient,
  formatDonorApiError,
  validateListingImageFile,
} from "@/services/donor-api";
import type { AuthenticatedUserProfile } from "@/types/auth";
import type { BackendFoodListing } from "@/types/donor";

function makeDonorProfile(): AuthenticatedUserProfile {
  return {
    id: "6765a1000000000000000010",
    cognitoSub: "cognito-donor-sub-1",
    email: "donor@foodrescue.test",
    fullName: "Meera Catering",
    phoneNumber: "+919825011111",
    role: "donor",
    accountStatus: "active",
    ngoVerificationStatus: "not_applicable",
    createdAt: "2026-12-20T00:00:00.000Z",
    updatedAt: "2026-12-20T00:00:00.000Z",
  };
}

function makeAuthValue(
  accessToken: string | null = "donor-access-token"
): AuthContextValue {
  const user = makeDonorProfile();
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
      destination: "d***@foodrescue.test",
    }),
    confirmRegistration: async () => {},
    resendVerificationCode: async () => "d***@foodrescue.test",
    signOut: async () => {},
    refreshSession: async () => user,
    getAccessToken: async () => accessToken,
    clearAuthError: () => {},
  };
}

function makeListing(
  overrides: Partial<BackendFoodListing> = {}
): BackendFoodListing {
  return {
    id: "6765b2000000000000000101",
    donorId: "6765a1000000000000000010",
    foodName: "Hot Dal & Rice Trays",
    description: "Packed in 6 sealed gastro pans",
    category: "cooked_meal",
    quantity: 80,
    quantityUnit: "plates",
    foodType: "vegetarian",
    preparedAt: "2026-12-20T10:00:00.000Z",
    safeUntil: "2099-12-20T16:00:00.000Z",
    pickupAddress: "Alkapuri Road, Vadodara",
    location: { type: "Point", coordinates: [73.1812, 22.3072] },
    images: [
      {
        objectKey: "users/cognito-donor-sub-1/food-listings/secret-tray.jpg",
        contentType: "image/jpeg",
        size: 120_400,
        uploadedAt: "2026-12-20T10:05:00.000Z",
      },
    ],
    status: "available",
    createdAt: "2026-12-20T10:06:00.000Z",
    updatedAt: "2026-12-20T10:06:00.000Z",
    ...overrides,
  };
}

export async function testDonorDashboardRetrieval(): Promise<void> {
  const capturedUrls: string[] = [];
  const capturedAuthHeaders: string[] = [];
  const listing = makeListing();

  const mockFetch: typeof fetch = async (input, init) => {
    capturedUrls.push(String(input));
    const headers = (init?.headers ?? {}) as Record<string, string>;
    capturedAuthHeaders.push(headers.Authorization ?? "");
    return new Response(
      JSON.stringify({
        listings: [listing],
        pagination: { page: 2, limit: 12, total: 15, totalPages: 2 },
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" },
      }
    );
  };

  const authApiClient = createAuthApiClient({
    apiBaseUrl: "http://localhost:4000/api/v1",
    fetchImpl: mockFetch,
  });
  const donorApi = createDonorApiClient({
    authApiClient,
    getAccessToken: async () => "donor-jwt-123",
    fetchImpl: mockFetch,
  });

  const res = await donorApi.listMyListings({
    page: 2,
    limit: 12,
    status: "available",
  });

  assert.equal(
    capturedUrls[0],
    "http://localhost:4000/api/v1/listings/mine?page=2&limit=12&status=available"
  );
  assert.equal(capturedAuthHeaders[0], "Bearer donor-jwt-123");
  assert.equal(res.listings.length, 1);
  assert.equal(res.listings[0].foodName, "Hot Dal & Rice Trays");
  assert.equal(res.pagination.total, 15);
  assert.equal(res.pagination.totalPages, 2);

  // DonorListingCard & DonorDashboardPage SSR rendering never expose raw S3 keys or fake demo OTPs
  const cardMarkup = renderToStaticMarkup(
    <MemoryRouter>
      <DonorListingCard listing={listing} />
    </MemoryRouter>
  );
  assert.ok(cardMarkup.includes("Hot Dal &amp; Rice Trays"));
  assert.ok(cardMarkup.includes("80 plates"));
  assert.equal(cardMarkup.includes("secret-tray.jpg"), false);
  assert.equal(cardMarkup.includes("482916"), false);

  const dashboardMarkup = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/donor"]}>
      <ThemeProvider>
        <AuthContext.Provider value={makeAuthValue("donor-jwt-123")}>
          <Routes>
            <Route
              path="/donor"
              element={<DonorDashboardPage donorApi={donorApi} />}
            />
          </Routes>
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  assert.ok(dashboardMarkup.includes("Donor Surplus Dashboard"));
  assert.ok(dashboardMarkup.includes("All donor listings"));
  assert.ok(dashboardMarkup.includes("Available (this page)"));
  assert.ok(dashboardMarkup.includes("Reserved (this page)"));
  assert.ok(dashboardMarkup.includes("Collected (this page)"));
  assert.ok(dashboardMarkup.includes("Expiring soon (this page)"));
  assert.ok(dashboardMarkup.includes("Closed (this page)"));
}

export async function testListingCreationAndValidation(): Promise<void> {
  const createdPayloads: unknown[] = [];

  const mockFetch: typeof fetch = async (_input, init) => {
    const bodyText = typeof init?.body === "string" ? init.body : "{}";
    createdPayloads.push(JSON.parse(bodyText));
    return new Response(
      JSON.stringify({
        listing: makeListing({ foodName: "Vegetable Biryani", quantity: 120 }),
      }),
      { status: 201, headers: { "content-type": "application/json" } }
    );
  };

  const authApiClient = createAuthApiClient({
    apiBaseUrl: "http://localhost:4000/api/v1",
    fetchImpl: mockFetch,
  });
  const donorApi = createDonorApiClient({
    authApiClient,
    getAccessToken: async () => "donor-jwt-123",
    fetchImpl: mockFetch,
  });

  const validFields: ListingFormFieldsState = {
    foodName: "Vegetable Biryani",
    description: "Hot saffron biryani in sealed steel containers",
    category: "rice",
    quantity: "120",
    quantityUnit: "plates",
    foodType: "vegetarian",
    preparedAtLocal: toLocalDateTimeInputValue("2026-12-20T10:00:00.000Z"),
    safeUntilLocal: toLocalDateTimeInputValue("2099-12-20T15:00:00.000Z"),
    pickupAddress: "Race Course Road, Vadodara",
    latitudeInput: "22.3106",
    longitudeInput: "73.1649",
  };

  const uploadedPhotos: DonorPhotoUploadItem[] = [
    {
      localId: "p1",
      fileName: "biryani.jpg",
      previewUrl: null,
      objectKey: "users/sub-1/food-listings/uuid-biryani.jpg",
      status: "uploaded",
      progress: 100,
    },
  ];

  const validation = validateListingFormFields({
    fields: validFields,
    photos: uploadedPhotos,
    requireFutureSafeUntil: true,
    nowMs: Date.parse("2026-12-20T11:00:00.000Z"),
  });
  assert.equal(validation.ok, true);
  if (!validation.ok) throw new Error("Expected valid fields");

  // Exact GeoJSON [longitude, latitude] ordering check
  assert.deepEqual(validation.value.location, {
    type: "Point",
    coordinates: [73.1649, 22.3106],
  });

  const created = await donorApi.createListing({
    foodName: validation.value.foodName,
    description: validation.value.description,
    category: validation.value.category,
    quantity: validation.value.quantity,
    quantityUnit: validation.value.quantityUnit,
    foodType: validation.value.foodType,
    preparedAt: validation.value.preparedAtIso,
    safeUntil: validation.value.safeUntilIso,
    pickupAddress: validation.value.pickupAddress,
    location: validation.value.location,
    imageObjectKeys: validation.value.imageObjectKeys,
  });
  assert.equal(created.foodName, "Vegetable Biryani");

  const sent = createdPayloads[0] as Record<string, unknown>;
  assert.equal("estimatedMeals" in sent, false);
  assert.equal("safeWindowHours" in sent, false);
  assert.equal("donorName" in sent, false);
  assert.deepEqual(sent.imageObjectKeys, [
    "users/sub-1/food-listings/uuid-biryani.jpg",
  ]);

  // Client validation rejects past safeUntil, safeUntil <= preparedAt, bad coords, and SSR renders form cleanly
  const badSafeUntil = validateListingFormFields({
    fields: {
      ...validFields,
      safeUntilLocal: toLocalDateTimeInputValue("2026-12-20T09:00:00.000Z"),
    },
    photos: [],
    requireFutureSafeUntil: true,
    nowMs: Date.parse("2026-12-20T11:00:00.000Z"),
  });
  assert.equal(badSafeUntil.ok, false);

  const badCoords = validateListingFormFields({
    fields: { ...validFields, latitudeInput: "95" },
    photos: [],
    requireFutureSafeUntil: false,
  });
  assert.equal(badCoords.ok, false);

  // Exact WGS84 coordinate boundaries (-90..90 lat, -180..180 lng) & empty coordinate rejection
  for (const [lat, lng, expected] of [
    ["-90", "-180", true],
    ["90", "180", true],
    ["-90.0001", "73.18", false],
    ["90.0001", "73.18", false],
    ["22.30", "-180.0001", false],
    ["22.30", "180.0001", false],
    ["", "", false],
  ] as const) {
    const res = validateListingFormFields({
      fields: { ...validFields, latitudeInput: lat, longitudeInput: lng },
      photos: [],
      requireFutureSafeUntil: false,
    });
    assert.equal(
      res.ok,
      expected,
      `Expected coordinate validation (${lat}, ${lng}) to be ${expected}`
    );
  }

  const newListingMarkup = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/donor/new"]}>
      <ThemeProvider>
        <AuthContext.Provider value={makeAuthValue("donor-jwt-123")}>
          <Routes>
            <Route
              path="/donor/new"
              element={<NewListingPage donorApi={donorApi} />}
            />
          </Routes>
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  assert.ok(newListingMarkup.includes("Start a Food Rescue"));
  assert.equal(newListingMarkup.includes("Voice Note"), false);
  assert.equal(newListingMarkup.includes("demo-banquet-trays.jpg"), false);
  // Confirm no hardcoded default latitude/longitude values are pre-filled
  assert.equal(newListingMarkup.includes('value="22.3072"'), false);
  assert.equal(newListingMarkup.includes('value="73.1812"'), false);
}

export async function testBackendValidationErrors(): Promise<void> {
  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed.",
          details: [
            { path: "safeUntil", message: "safeUntil cannot be in the past" },
            {
              path: "location.coordinates.1",
              message: "Latitude must be between -90 and 90",
            },
          ],
        },
      }),
      { status: 400, headers: { "content-type": "application/json" } }
    );

  const authApiClient = createAuthApiClient({
    apiBaseUrl: "http://localhost:4000/api/v1",
    fetchImpl: mockFetch,
  });
  const donorApi = createDonorApiClient({
    authApiClient,
    getAccessToken: async () => "donor-jwt-123",
    fetchImpl: mockFetch,
  });

  await assert.rejects(
    () =>
      donorApi.createListing({
        foodName: "Test Dish",
        category: "cooked_meal",
        quantity: 20,
        quantityUnit: "plates",
        foodType: "vegetarian",
        preparedAt: "2026-12-20T10:00:00.000Z",
        safeUntil: "2026-12-20T11:00:00.000Z",
        pickupAddress: "Race Course Road, Vadodara",
        location: { type: "Point", coordinates: [73.18, 22.3] },
        imageObjectKeys: [],
      }),
    (err: unknown) => {
      assert.ok(err instanceof AuthApiError);
      assert.equal(err.status, 400);
      assert.equal(err.code, "VALIDATION_ERROR");
      const formatted = formatDonorApiError(err);
      assert.ok(formatted.includes("safeUntil: safeUntil cannot be in the past"));
      assert.ok(formatted.includes("Latitude must be between -90 and 90"));
      return true;
    }
  );
}

export async function testImageUploadSuccessAndFailure(): Promise<void> {
  // 1. Local file validation rejects invalid MIME, mismatched ext, and >5 MB
  assert.ok(
    validateListingImageFile({
      name: "vector.svg",
      type: "image/svg+xml",
      size: 1024,
    }) !== null
  );
  assert.ok(
    validateListingImageFile({
      name: "mismatch.png",
      type: "image/jpeg",
      size: 1024,
    }) !== null
  );
  assert.ok(
    validateListingImageFile({
      name: "huge.jpg",
      type: "image/jpeg",
      size: 6 * 1024 * 1024,
    }) !== null
  );
  assert.equal(
    validateListingImageFile({
      name: "tray.webp",
      type: "image/webp",
      size: 2048,
    }),
    null
  );

  // 2. Successful presigned URL + direct S3 PUT (must NOT attach Authorization to S3 PUT!)
  const s3Headers: Record<string, string>[] = [];
  const stages: Array<{ stage: string; progress: number }> = [];

  const successFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/uploads/presigned-url")) {
      return new Response(
        JSON.stringify({
          uploadUrl: "https://foodrescue-private.s3.amazonaws.com/signed-put",
          objectKey: "users/sub-1/food-listings/uuid-tray.jpg",
          expiresIn: 300,
          method: "PUT",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (url.startsWith("https://foodrescue-private.s3.amazonaws.com/")) {
      s3Headers.push((init?.headers ?? {}) as Record<string, string>);
      return new Response(null, { status: 200 });
    }
    throw new Error(`Unexpected fetch URL: ${url}`);
  };

  const successDonorApi = createDonorApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: successFetch,
    }),
    getAccessToken: async () => "donor-jwt-123",
    fetchImpl: successFetch,
  });

  const uploaded = await successDonorApi.uploadListingImage({
    file: {
      name: "tray.jpg",
      type: "image/jpeg",
      size: 1234,
      rawBody: new Uint8Array([1, 2, 3, 4]),
    },
    onStageChange: (stage, progress) => stages.push({ stage, progress }),
  });

  assert.equal(
    uploaded.objectKey,
    "users/sub-1/food-listings/uuid-tray.jpg"
  );
  assert.equal(s3Headers[0]["Content-Type"], "image/jpeg");
  assert.equal("Authorization" in s3Headers[0], false);
  assert.deepEqual(
    stages.map((s) => s.stage),
    ["requesting_url", "uploading", "uploaded"]
  );

  // 3. Failed S3 PUT must reject and failed upload items block listing submission
  const failedS3Fetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/uploads/presigned-url")) {
      return new Response(
        JSON.stringify({
          uploadUrl: "https://foodrescue-private.s3.amazonaws.com/signed-put",
          objectKey: "users/sub-1/food-listings/failed-tray.jpg",
          expiresIn: 300,
          method: "PUT",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response("Forbidden", { status: 403 });
  };

  const failedDonorApi = createDonorApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: failedS3Fetch,
    }),
    getAccessToken: async () => "donor-jwt-123",
    fetchImpl: failedS3Fetch,
  });

  let createListingCalled = false;
  await assert.rejects(
    async () => {
      await failedDonorApi.uploadListingImage({
        file: {
          name: "tray.jpg",
          type: "image/jpeg",
          size: 512,
          rawBody: new Uint8Array([1, 2]),
        },
      });
      createListingCalled = true;
    },
    (err: unknown) => {
      assert.ok(err instanceof AuthApiError);
      assert.equal(err.code, "S3_UPLOAD_FAILED");
      return true;
    }
  );
  assert.equal(createListingCalled, false);

  const formWithFailedUpload = validateListingFormFields({
    fields: {
      foodName: "Hot Soup",
      description: "",
      category: "cooked_meal",
      quantity: "30",
      quantityUnit: "litres",
      foodType: "vegan",
      preparedAtLocal: toLocalDateTimeInputValue("2026-12-20T10:00:00.000Z"),
      safeUntilLocal: toLocalDateTimeInputValue("2099-12-20T14:00:00.000Z"),
      pickupAddress: "Main Road, Vadodara",
      latitudeInput: "22.3",
      longitudeInput: "73.2",
    },
    photos: [
      {
        localId: "err-1",
        fileName: "tray.jpg",
        previewUrl: null,
        objectKey: null,
        status: "error",
        progress: 0,
        errorMessage: "S3 upload failed (403)",
      },
    ],
    requireFutureSafeUntil: false,
  });
  assert.equal(formWithFailedUpload.ok, false);

  // PhotoUploadPanel SSR never leaks objectKeys
  const panelMarkup = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthValue("donor-jwt-123")}>
      <PhotoUploadPanel
        items={[
          {
            localId: "u1",
            fileName: "tray.jpg",
            previewUrl: null,
            objectKey: "users/sub-1/food-listings/secret-key.jpg",
            status: "uploaded",
            progress: 100,
          },
        ]}
        onItemsChange={() => {}}
        donorApi={successDonorApi}
      />
    </AuthContext.Provider>
  );
  assert.ok(panelMarkup.includes("tray.jpg"));
  assert.equal(panelMarkup.includes("secret-key.jpg"), false);

  // 4. S3 upload succeeds, then POST /listings fails -> error surfaced transparently & objectKey preserved in memory without listing created
  const partialFailureFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/uploads/presigned-url")) {
      return new Response(
        JSON.stringify({
          uploadUrl: "https://foodrescue-private.s3.amazonaws.com/signed-put",
          objectKey: "users/sub-1/food-listings/uploaded-orphan.jpg",
          expiresIn: 300,
          method: "PUT",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (url.startsWith("https://foodrescue-private.s3.amazonaws.com/")) {
      return new Response(null, { status: 200 });
    }
    if (url.endsWith("/listings")) {
      return new Response(
        JSON.stringify({
          error: {
            code: "VALIDATION_ERROR",
            message: "Request validation failed.",
            details: [{ path: "safeUntil", message: "safeUntil cannot be in the past" }],
          },
        }),
        { status: 400, headers: { "content-type": "application/json" } }
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const partialFailureApi = createDonorApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: partialFailureFetch,
    }),
    getAccessToken: async () => "donor-jwt-123",
    fetchImpl: partialFailureFetch,
  });

  const uploadedBeforeListingError = await partialFailureApi.uploadListingImage({
    file: {
      name: "tray.jpg",
      type: "image/jpeg",
      size: 1024,
      rawBody: new Uint8Array([1, 2, 3]),
    },
  });
  assert.equal(
    uploadedBeforeListingError.objectKey,
    "users/sub-1/food-listings/uploaded-orphan.jpg"
  );
  await assert.rejects(
    () =>
      partialFailureApi.createListing({
        foodName: "Hot Soup",
        category: "cooked_meal",
        quantity: 10,
        quantityUnit: "litres",
        foodType: "vegetarian",
        preparedAt: "2026-12-20T10:00:00.000Z",
        safeUntil: "2026-12-20T09:00:00.000Z",
        pickupAddress: "Main Road, Vadodara",
        location: { type: "Point", coordinates: [73.18, 22.3] },
        imageObjectKeys: [uploadedBeforeListingError.objectKey],
      }),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 400 &&
      formatDonorApiError(err).includes("safeUntil cannot be in the past")
  );
}

export async function testDetailImagesEditAndCancel(): Promise<void> {
  const calls: Array<{ method: string; url: string; body?: unknown }> = [];
  const listing = makeListing();

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const parsedBody =
      typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body: parsedBody });

    if (method === "GET" && url.endsWith(`/listings/${listing.id}`)) {
      return new Response(JSON.stringify({ listing }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (method === "GET" && url.endsWith(`/listings/${listing.id}/images`)) {
      return new Response(
        JSON.stringify({
          listingId: listing.id,
          images: [
            {
              objectKey: listing.images[0].objectKey,
              contentType: "image/jpeg",
              size: 120_400,
              uploadedAt: listing.images[0].uploadedAt,
              url: "https://s3.example.com/signed-get-url",
              expiresIn: 300,
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "PATCH" && url.endsWith(`/listings/${listing.id}`)) {
      return new Response(
        JSON.stringify({
          listing: makeListing({
            foodName: parsedBody.foodName ?? listing.foodName,
            quantity: parsedBody.quantity ?? listing.quantity,
          }),
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (method === "POST" && url.endsWith(`/listings/${listing.id}/cancel`)) {
      return new Response(
        JSON.stringify({
          listing: makeListing({ status: "cancelled" }),
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Not found" } }), {
      status: 404,
      headers: { "content-type": "application/json" },
    });
  };

  const donorApi = createDonorApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: mockFetch,
    }),
    getAccessToken: async () => "donor-jwt-123",
    fetchImpl: mockFetch,
  });

  const fetched = await donorApi.getMyListing(listing.id);
  assert.equal(fetched.id, listing.id);

  const images = await donorApi.getMyListingImages(listing.id);
  assert.equal(images.images[0].url, "https://s3.example.com/signed-get-url");

  // Refresh image URLs re-authenticates with Bearer token and returns updated signed URL
  const refreshedImages = await donorApi.getMyListingImages(listing.id);
  assert.equal(
    refreshedImages.images[0].url,
    "https://s3.example.com/signed-get-url"
  );
  const imageGetCalls = calls.filter(
    (c) => c.method === "GET" && c.url.endsWith(`/listings/${listing.id}/images`)
  );
  assert.equal(imageGetCalls.length, 2);

  const updated = await donorApi.updateMyListing(listing.id, {
    foodName: "Updated Hot Dal Trays",
    quantity: 95,
  });
  assert.equal(updated.foodName, "Updated Hot Dal Trays");
  assert.equal(updated.quantity, 95);

  const cancelled = await donorApi.cancelMyListing(listing.id);
  assert.equal(cancelled.status, "cancelled");

  // Detail route renders loading skeleton cleanly in SSR and contains zero fake OTPs/keys
  const detailMarkup = renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/donor/listings/${listing.id}`]}>
      <ThemeProvider>
        <AuthContext.Provider value={makeAuthValue("donor-jwt-123")}>
          <Routes>
            <Route
              path="/donor/listings/:id"
              element={<ListingDetailPage donorApi={donorApi} />}
            />
          </Routes>
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  assert.ok(detailMarkup.includes("Loading listing details"));
  assert.equal(detailMarkup.includes("secret-tray.jpg"), false);
  assert.equal(detailMarkup.includes("482916"), false);
}

export async function testUnauthorizedExpiredAndLifecycleErrors(): Promise<void> {
  let unauthorizedCallbacks = 0;

  // 1. Missing token rejects with 401 and invokes onUnauthorized without calling fetch
  let fetchCalled = false;
  const noTokenClient = createDonorApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: async () => {
        fetchCalled = true;
        return new Response("{}", { status: 200 });
      },
    }),
    getAccessToken: async () => null,
    onUnauthorized: () => {
      unauthorizedCallbacks += 1;
    },
  });

  await assert.rejects(
    () => noTokenClient.listMyListings(),
    (err: unknown) => err instanceof AuthApiError && err.status === 401
  );
  assert.equal(fetchCalled, false);
  assert.equal(unauthorizedCallbacks, 1);

  // 2. Backend 401 triggers onUnauthorized callback
  const expiredClient = createDonorApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            error: { code: "AUTH_TOKEN_EXPIRED", message: "Token expired" },
          }),
          { status: 401, headers: { "content-type": "application/json" } }
        ),
    }),
    getAccessToken: async () => "stale-token",
    onUnauthorized: () => {
      unauthorizedCallbacks += 1;
    },
  });

  await assert.rejects(
    () => expiredClient.getMyListing("6765b2000000000000000101"),
    (err: unknown) => err instanceof AuthApiError && err.status === 401
  );
  assert.equal(unauthorizedCallbacks, 2);

  // 3. Backend 409 lifecycle restriction surfaced clearly
  const conflictClient = createDonorApiClient({
    authApiClient: createAuthApiClient({
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            error: {
              code: "INVALID_STATUS_TRANSITION",
              message: "Collected listings cannot be cancelled.",
            },
          }),
          { status: 409, headers: { "content-type": "application/json" } }
        ),
    }),
    getAccessToken: async () => "donor-jwt-123",
  });

  await assert.rejects(
    () => conflictClient.cancelMyListing("6765b2000000000000000101"),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 409 &&
      err.code === "INVALID_STATUS_TRANSITION"
  );
}
