export const USER_ROLES = ["donor", "ngo", "volunteer", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACCOUNT_STATUSES = ["active", "suspended"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const NGO_VERIFICATION_STATUSES = [
  "not_applicable",
  "pending",
  "verified",
  "rejected",
] as const;
export type NgoVerificationStatus = (typeof NGO_VERIFICATION_STATUSES)[number];

export interface UserProfile {
  id: string;
  cognitoSub: string;
  email: string | null;
  fullName: string;
  phoneNumber: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  ngoVerificationStatus: NgoVerificationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateMyProfileInput {
  fullName?: string;
  phoneNumber?: string | null;
}
