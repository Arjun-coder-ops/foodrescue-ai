export const BACKEND_USER_ROLES = [
  "donor",
  "ngo",
  "volunteer",
  "admin",
] as const;
export type BackendUserRole = (typeof BACKEND_USER_ROLES)[number];

export type AccountStatus = "active" | "suspended";
export type NgoVerificationStatus =
  | "not_applicable"
  | "pending"
  | "verified"
  | "rejected";

export interface AuthenticatedUserProfile {
  id: string;
  cognitoSub: string;
  email: string | null;
  fullName: string;
  phoneNumber: string | null;
  role: BackendUserRole;
  accountStatus: AccountStatus;
  ngoVerificationStatus: NgoVerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "suspended";

export function getDefaultRouteForRole(role: BackendUserRole): string {
  switch (role) {
    case "donor":
      return "/donor";
    case "ngo":
      return "/ngo";
    case "volunteer":
      return "/volunteer";
    case "admin":
      return "/admin";
  }
}

export function isVerifiedNgoUser(
  user: AuthenticatedUserProfile | null
): boolean {
  return (
    user !== null &&
    user.role === "ngo" &&
    user.ngoVerificationStatus === "verified"
  );
}
