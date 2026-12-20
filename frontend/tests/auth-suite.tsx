import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/app/layouts/AppLayout";
import { NgoMarketplacePage } from "@/pages/ngo/NgoMarketplacePage";
import { GetStartedPage } from "@/pages/auth/GetStartedPage";
import { SignInPage } from "@/pages/auth/SignInPage";
import {
  RedirectIfAuthenticated,
  RequireAuth,
  RequireRole,
  RequireVerifiedNgo,
} from "@/components/auth/RouteGuards";
import { ThemeProvider } from "@/components/theme-provider";
import { loadFrontendEnv } from "@/config/env";
import { AuthContext, type AuthContextValue } from "@/context/AuthContext";
import { DemoStoreProvider } from "@/context/DemoStoreContext";
import { AuthApiError, createAuthApiClient } from "@/services/auth-api";
import {
  CognitoAuthError,
  createCognitoAuthService,
  type CognitoSdkAdapter,
} from "@/services/cognito-auth";
import {
  isVerifiedNgoUser,
  type AuthStatus,
  type AuthenticatedUserProfile,
} from "@/types/auth";

function makeProfile(
  overrides: Partial<AuthenticatedUserProfile> = {}
): AuthenticatedUserProfile {
  return {
    id: "6765a1000000000000000001",
    cognitoSub: "cognito-sub-1",
    email: "donor@foodrescue.test",
    fullName: "Vikram Desai",
    phoneNumber: "+919825011111",
    role: "donor",
    accountStatus: "active",
    ngoVerificationStatus: "not_applicable",
    createdAt: "2026-12-20T00:00:00.000Z",
    updatedAt: "2026-12-20T00:00:00.000Z",
    ...overrides,
  };
}

function makeAuthContextValue(
  overrides: Partial<AuthContextValue> = {}
): AuthContextValue {
  return {
    status: "unauthenticated",
    user: null,
    authError: null,
    isCognitoConfigured: true,
    missingCognitoVars: [],
    cognitoConfigError: null,
    signIn: async () => makeProfile(),
    registerDonor: async () => ({
      userConfirmed: false,
      destination: "d***@foodrescue.test",
    }),
    confirmRegistration: async () => {},
    resendVerificationCode: async () => "d***@foodrescue.test",
    signOut: async () => {},
    refreshSession: async () => null,
    getAccessToken: async () => null,
    clearAuthError: () => {},
    ...overrides,
  };
}

function createMockCognitoSuite() {
  let signedOutCount = 0;
  let activeSession: { accessToken: string; expiresAtMs: number } | null = null;
  const signUpCalls: Array<{ fullName: string; email: string }> = [];

  const mockAdapter: CognitoSdkAdapter = {
    async signIn({ email, password }) {
      if (password !== "CorrectPass!1") {
        throw new CognitoAuthError(
          "INVALID_CREDENTIALS",
          "Incorrect email or password."
        );
      }
      activeSession = {
        accessToken: `access-token-for-${email}`,
        expiresAtMs: Date.now() + 3600_000,
      };
      return activeSession;
    },
    async signUp({ fullName, email }) {
      signUpCalls.push({ fullName, email });
      return { userConfirmed: false, destination: email };
    },
    async confirmSignUp({ code }) {
      if (code !== "123456") {
        throw new CognitoAuthError(
          "CODE_MISMATCH",
          "The verification code entered is invalid."
        );
      }
    },
    async resendConfirmationCode(email) {
      return email;
    },
    async restoreSession() {
      return activeSession;
    },
    signOut() {
      signedOutCount += 1;
      activeSession = null;
    },
  };

  const cognito = createCognitoAuthService(
    loadFrontendEnv({
      VITE_AWS_REGION: "ap-south-1",
      VITE_COGNITO_USER_POOL_ID: "ap-south-1_TestPool",
      VITE_COGNITO_CLIENT_ID: "testclient123",
    }),
    mockAdapter
  );

  return {
    cognito,
    signUpCalls,
    getSignedOutCount: () => signedOutCount,
  };
}

export async function testEnvironmentConfigValidation() {
  const missing = loadFrontendEnv({
    VITE_API_BASE_URL: "http://localhost:5000/api/v1",
  });
  assert.equal(missing.isCognitoConfigured, false);
  assert.deepEqual(missing.missingCognitoVars, [
    "VITE_AWS_REGION",
    "VITE_COGNITO_USER_POOL_ID",
    "VITE_COGNITO_CLIENT_ID",
  ]);

  const mismatch = loadFrontendEnv({
    VITE_AWS_REGION: "ap-south-1",
    VITE_COGNITO_USER_POOL_ID: "us-east-1_Pool123",
    VITE_COGNITO_CLIENT_ID: "client123456",
  });
  assert.equal(mismatch.isCognitoConfigured, false);
  assert.ok(mismatch.cognitoConfigError?.includes("region prefix"));

  const valid = loadFrontendEnv({
    VITE_API_BASE_URL: "http://localhost:5000/api/v1/",
    VITE_AWS_REGION: "ap-south-1",
    VITE_COGNITO_USER_POOL_ID: "ap-south-1_Pool123",
    VITE_COGNITO_CLIENT_ID: "client123456",
  });
  assert.equal(valid.isCognitoConfigured, true);
  assert.equal(valid.apiBaseUrl, "http://localhost:5000/api/v1");
}

export async function testSuccessfulAndFailedLogin() {
  const { cognito } = createMockCognitoSuite();

  await assert.rejects(
    () => cognito.signIn({ email: "donor@test.org", password: "wrong" }),
    (err: unknown) =>
      err instanceof CognitoAuthError && err.code === "INVALID_CREDENTIALS"
  );

  const session = await cognito.signIn({
    email: "donor@test.org",
    password: "CorrectPass!1",
  });
  assert.equal(session.accessToken, "access-token-for-donor@test.org");
}

export async function testRegistrationAndConfirmation() {
  const { cognito, signUpCalls } = createMockCognitoSuite();
  const reg = await cognito.signUp({
    fullName: "Asha Patel",
    email: "asha@test.org",
    password: "CorrectPass!1",
  });
  assert.equal(reg.userConfirmed, false);
  assert.equal(signUpCalls.length, 1);

  await assert.rejects(
    () => cognito.confirmSignUp({ email: "asha@test.org", code: "000000" }),
    (err: unknown) =>
      err instanceof CognitoAuthError && err.code === "CODE_MISMATCH"
  );

  await cognito.confirmSignUp({ email: "asha@test.org", code: "123456" });

  // Sign in after confirmation and verify subsequent /api/v1/auth/me profile sync uses access token
  const tokenSession = await cognito.signIn({
    email: "asha@test.org",
    password: "CorrectPass!1",
  });
  let receivedAuthHeader: string | null = null;
  const api = createAuthApiClient({
    apiBaseUrl: "http://localhost:5000/api/v1",
    fetchImpl: async (_input, init) => {
      receivedAuthHeader = new Headers(init?.headers).get("Authorization");
      return new Response(
        JSON.stringify({
          user: makeProfile({
            email: "asha@test.org",
            fullName: "Asha Patel",
            role: "donor",
          }),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
  });
  const syncedProfile = await api.fetchCurrentUser(tokenSession.accessToken);
  assert.equal(receivedAuthHeader, `Bearer ${tokenSession.accessToken}`);
  assert.equal(syncedProfile.role, "donor");
  assert.equal(syncedProfile.email, "asha@test.org");
}

export async function testSessionRestorationAndLogout() {
  const { cognito, getSignedOutCount } = createMockCognitoSuite();
  assert.equal(await cognito.restoreSession(), null);

  await cognito.signIn({
    email: "donor@test.org",
    password: "CorrectPass!1",
  });

  const restored = await cognito.restoreSession();
  assert.equal(restored?.accessToken, "access-token-for-donor@test.org");
  assert.equal(
    await cognito.getAccessToken(),
    "access-token-for-donor@test.org"
  );

  await cognito.signOut();
  assert.equal(getSignedOutCount(), 1);
  assert.equal(await cognito.restoreSession(), null);
  assert.equal(await cognito.getAccessToken(), null);
}

export async function testTokenAttachmentExpiredAndSuspendedHandling() {
  const seenHeaders: Array<string | null> = [];
  const seenUrls: string[] = [];

  const mockFetch: typeof fetch = async (input, init) => {
    seenUrls.push(String(input));
    const headers = new Headers(init?.headers);
    const authHeader = headers.get("Authorization");
    seenHeaders.push(authHeader);

    if (authHeader === "Bearer expired-access-token") {
      return new Response(
        JSON.stringify({
          error: {
            code: "AUTH_TOKEN_EXPIRED",
            message: "Access token expired.",
          },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    if (authHeader === "Bearer suspended-access-token") {
      return new Response(
        JSON.stringify({
          error: {
            code: "ACCOUNT_SUSPENDED",
            message: "Account is suspended.",
          },
        }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        user: makeProfile({ role: "volunteer", fullName: "Rohan Volunteer" }),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const api = createAuthApiClient({
    apiBaseUrl: "http://localhost:5000/api/v1",
    fetchImpl: mockFetch,
  });

  const user = await api.fetchCurrentUser("valid-access-token");
  assert.equal(user.role, "volunteer");
  assert.equal(seenUrls[0], "http://localhost:5000/api/v1/auth/me");
  assert.equal(seenHeaders[0], "Bearer valid-access-token");

  await assert.rejects(
    () => api.fetchCurrentUser("expired-access-token"),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 401 &&
      err.code === "AUTH_TOKEN_EXPIRED"
  );

  await assert.rejects(
    () => api.fetchCurrentUser("suspended-access-token"),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 403 &&
      err.code === "ACCOUNT_SUSPENDED"
  );

  // Missing token fails immediately before network request
  await assert.rejects(
    () => api.fetchCurrentUser(""),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 401 &&
      err.code === "AUTH_REQUIRED"
  );

  // Backend 503 / network error maps cleanly
  const failingApi = createAuthApiClient({
    apiBaseUrl: "http://localhost:5000/api/v1",
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "DATABASE_UNAVAILABLE",
            message: "Database unavailable.",
          },
        }),
        { status: 503, headers: { "Content-Type": "application/json" } }
      ),
  });
  await assert.rejects(
    () => failingApi.fetchCurrentUser("valid-access-token"),
    (err: unknown) =>
      err instanceof AuthApiError &&
      err.status === 503 &&
      err.code === "DATABASE_UNAVAILABLE"
  );
}

export async function testRouteProtectionAndRoleGuards() {
  const renderProtected = (
    initialPath: string,
    status: AuthStatus,
    user: AuthenticatedUserProfile | null
  ) =>
    renderToStaticMarkup(
      <AuthContext.Provider value={makeAuthContextValue({ status, user })}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route
              path="/auth/sign-in"
              element={
                <RedirectIfAuthenticated>
                  <div>SIGN_IN_VIEW</div>
                </RedirectIfAuthenticated>
              }
            />
            <Route element={<RequireAuth />}>
              <Route path="/overview" element={<div>OVERVIEW_VIEW</div>} />
              <Route element={<RequireRole allowedRoles={["donor"]} />}>
                <Route path="/donor" element={<div>DONOR_VIEW</div>} />
              </Route>
              <Route element={<RequireRole allowedRoles={["ngo"]} />}>
                <Route path="/ngo" element={<div>NGO_VIEW</div>} />
              </Route>
              <Route element={<RequireRole allowedRoles={["volunteer"]} />}>
                <Route path="/volunteer" element={<div>VOLUNTEER_VIEW</div>} />
              </Route>
              <Route element={<RequireRole allowedRoles={["admin"]} />}>
                <Route path="/admin" element={<div>ADMIN_VIEW</div>} />
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

  // Loading state renders skeleton
  assert.ok(
    renderProtected("/donor", "loading", null).includes(
      "Restoring authenticated session"
    )
  );

  // Unauthenticated & suspended users cannot access protected views
  assert.equal(
    renderProtected("/donor", "unauthenticated", null).includes("DONOR_VIEW"),
    false
  );

  const suspendedDonor = makeProfile({
    role: "donor",
    accountStatus: "suspended",
  });
  assert.equal(
    renderProtected("/donor", "suspended", suspendedDonor).includes(
      "DONOR_VIEW"
    ),
    false
  );

  // Role-based route enforcement
  const donor = makeProfile({ role: "donor" });
  assert.ok(
    renderProtected("/donor", "authenticated", donor).includes("DONOR_VIEW")
  );
  const donorOnAdmin = renderProtected("/admin", "authenticated", donor);
  assert.equal(donorOnAdmin.includes("ADMIN_VIEW"), false);
  assert.ok(donorOnAdmin.includes("Access Restricted for Current Role"));

  const volunteer = makeProfile({ role: "volunteer" });
  assert.ok(
    renderProtected("/volunteer", "authenticated", volunteer).includes(
      "VOLUNTEER_VIEW"
    )
  );
  assert.equal(
    renderProtected("/donor", "authenticated", volunteer).includes(
      "DONOR_VIEW"
    ),
    false
  );

  const admin = makeProfile({ role: "admin" });
  assert.ok(
    renderProtected("/admin", "authenticated", admin).includes("ADMIN_VIEW")
  );

  // Authenticated user visiting /auth/sign-in redirects away
  assert.equal(
    renderProtected("/auth/sign-in", "authenticated", donor).includes(
      "SIGN_IN_VIEW"
    ),
    false
  );
}

export async function testPendingNgoSuspendedUiAndNoRoleEscalation() {
  const pendingNgo = makeProfile({
    role: "ngo",
    fullName: "Meera Deshmukh",
    ngoVerificationStatus: "pending",
  });
  assert.equal(isVerifiedNgoUser(pendingNgo), false);

  const appShellHtml = renderToStaticMarkup(
    <ThemeProvider defaultTheme="light" storageKey="foodrescue-theme-test">
      <AuthContext.Provider
        value={makeAuthContextValue({
          status: "authenticated",
          user: pendingNgo,
        })}
      >
        <DemoStoreProvider>
          <MemoryRouter initialEntries={["/ngo"]}>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/ngo" element={<div>NGO_PAGE_CONTENT</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </DemoStoreProvider>
      </AuthContext.Provider>
    </ThemeProvider>
  );

  assert.ok(appShellHtml.includes("NGO verification pending admin review"));
  assert.ok(appShellHtml.includes("NGO Verification: pending"));
  assert.equal(appShellHtml.includes("Switch demo role"), false);
  assert.ok(appShellHtml.includes("Sign out"));

  const signInSuspendedHtml = renderToStaticMarkup(
    <AuthContext.Provider
      value={makeAuthContextValue({
        status: "suspended",
        authError: "Your account is suspended.",
      })}
    >
      <MemoryRouter initialEntries={["/auth/sign-in"]}>
        <SignInPage />
      </MemoryRouter>
    </AuthContext.Provider>
  );
  assert.ok(signInSuspendedHtml.includes("Account suspended"));
  assert.equal(signInSuspendedHtml.includes("Select demo role"), false);

  const registerHtml = renderToStaticMarkup(
    <AuthContext.Provider value={makeAuthContextValue()}>
      <MemoryRouter initialEntries={["/get-started"]}>
        <GetStartedPage />
      </MemoryRouter>
    </AuthContext.Provider>
  );
  assert.ok(registerHtml.includes("Default Role: Donor"));
  assert.ok(registerHtml.includes("Register as Food Donor"));
  assert.equal(registerHtml.includes("Select role"), false);
}

export async function testPendingRejectedNgoRestrictionsAndLocalStorageTampering() {
  const renderNgoRoute = (
    path: string,
    ngoStatus: AuthenticatedUserProfile["ngoVerificationStatus"]
  ) => {
    const ngoUser = makeProfile({
      role: "ngo",
      fullName: "Meera Deshmukh",
      ngoVerificationStatus: ngoStatus,
    });
    return renderToStaticMarkup(
      <ThemeProvider defaultTheme="light" storageKey="foodrescue-theme-test">
        <AuthContext.Provider
          value={makeAuthContextValue({
            status: "authenticated",
            user: ngoUser,
          })}
        >
          <DemoStoreProvider>
            <MemoryRouter initialEntries={[path]}>
              <Routes>
                <Route element={<RequireAuth />}>
                  <Route element={<RequireRole allowedRoles={["ngo"]} />}>
                    <Route path="/ngo" element={<NgoMarketplacePage />} />
                    <Route element={<RequireVerifiedNgo />}>
                      <Route
                        path="/ngo/offers/:id"
                        element={<div>VERIFIED_OFFER_DETAIL</div>}
                      />
                    </Route>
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
                        element={<div>VERIFIED_PICKUP_DISPATCH</div>}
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
  };

  // Pending NGO can view /ngo status page, but accept/reject controls are locked
  const pendingMarketplace = renderNgoRoute("/ngo", "pending");
  assert.ok(pendingMarketplace.includes("Verification required"));
  assert.equal(pendingMarketplace.includes("Reject &amp; escalate"), false);

  // Pending and rejected NGOs cannot open verified-NGO routes (/ngo/offers/:id or /pickups)
  const pendingOfferRoute = renderNgoRoute("/ngo/offers/off-1", "pending");
  assert.equal(pendingOfferRoute.includes("VERIFIED_OFFER_DETAIL"), false);
  assert.ok(pendingOfferRoute.includes("Verified NGO Status Required"));

  const rejectedPickupRoute = renderNgoRoute("/pickups", "rejected");
  assert.equal(rejectedPickupRoute.includes("VERIFIED_PICKUP_DISPATCH"), false);
  assert.ok(rejectedPickupRoute.includes("Verified NGO Status Required"));

  // Verified NGO can open /ngo/offers/:id and /pickups
  assert.ok(
    renderNgoRoute("/ngo/offers/off-1", "verified").includes(
      "VERIFIED_OFFER_DETAIL"
    )
  );

  // Tampering with localStorage demo store cannot grant admin role in RequireRole or AppLayout
  globalThis.localStorage.setItem(
    "foodrescue-demo-store-v1",
    JSON.stringify({
      activeRole: "admin",
      activeUser: { role: "admin", name: "Tampered Admin" },
    })
  );

  const donorUser = makeProfile({ role: "donor", fullName: "Legit Donor" });
  const tamperedAdminAttempt = renderToStaticMarkup(
    <ThemeProvider defaultTheme="light" storageKey="foodrescue-theme-test">
      <AuthContext.Provider
        value={makeAuthContextValue({
          status: "authenticated",
          user: donorUser,
        })}
      >
        <DemoStoreProvider>
          <MemoryRouter initialEntries={["/admin"]}>
            <Routes>
              <Route element={<AppLayout />}>
                <Route element={<RequireRole allowedRoles={["admin"]} />}>
                  <Route path="/admin" element={<div>SECRET_ADMIN_VIEW</div>} />
                </Route>
              </Route>
            </Routes>
          </MemoryRouter>
        </DemoStoreProvider>
      </AuthContext.Provider>
    </ThemeProvider>
  );

  assert.equal(tamperedAdminAttempt.includes("SECRET_ADMIN_VIEW"), false);
  assert.equal(tamperedAdminAttempt.includes("Admin Console"), false);
  assert.ok(tamperedAdminAttempt.includes("Access Restricted for Current Role"));
}
