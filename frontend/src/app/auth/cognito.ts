import { Amplify } from "aws-amplify";
import {
  fetchAuthSession,
  fetchUserAttributes,
} from "aws-amplify/auth";
import { roleFromCognitoGroups } from "./access";
import type { UserRole } from "@/types";

const userPoolId = import.meta.env.VITE_COGNITO_USER_POOL_ID?.trim();
const userPoolClientId = import.meta.env.VITE_COGNITO_USER_POOL_CLIENT_ID?.trim();

export const isCognitoConfigured = Boolean(userPoolId && userPoolClientId);

if (isCognitoConfigured && userPoolId && userPoolClientId) {
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId,
        userPoolClientId,
        loginWith: { email: true },
      },
    },
  });
}

export interface AuthenticatedProfile {
  id: string;
  email: string;
  name: string;
  phoneNumber: string;
  role: UserRole | null;
}

export async function getAuthenticatedProfile(): Promise<AuthenticatedProfile | null> {
  const session = await fetchAuthSession();
  const claims = session.tokens?.idToken?.payload;
  if (!claims || typeof claims.sub !== "string") return null;

  const attributes = await fetchUserAttributes();
  const email = attributes.email ?? "";

  return {
    id: claims.sub,
    email,
    name: attributes.name ?? attributes.given_name ?? email,
    phoneNumber: attributes.phone_number ?? "",
    role: roleFromCognitoGroups(claims["cognito:groups"]),
  };
}
