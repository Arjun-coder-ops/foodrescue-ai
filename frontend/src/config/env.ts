export interface FrontendEnvConfig {
  readonly apiBaseUrl: string;
  readonly awsRegion: string | undefined;
  readonly cognitoUserPoolId: string | undefined;
  readonly cognitoClientId: string | undefined;
  readonly isCognitoConfigured: boolean;
  readonly missingCognitoVars: readonly string[];
  readonly cognitoConfigError: string | null;
}

function readOptionalTrimmed(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function loadFrontendEnv(
  source: Record<string, unknown> = import.meta.env
): FrontendEnvConfig {
  const rawApiUrl =
    readOptionalTrimmed(source.VITE_API_BASE_URL) ??
    "http://localhost:5000/api/v1";
  const apiBaseUrl = rawApiUrl.replace(/\/+$/, "");

  const awsRegion = readOptionalTrimmed(source.VITE_AWS_REGION);
  const cognitoUserPoolId = readOptionalTrimmed(
    source.VITE_COGNITO_USER_POOL_ID
  );
  const cognitoClientId = readOptionalTrimmed(source.VITE_COGNITO_CLIENT_ID);

  const missingCognitoVars: string[] = [];
  if (!awsRegion) missingCognitoVars.push("VITE_AWS_REGION");
  if (!cognitoUserPoolId) missingCognitoVars.push("VITE_COGNITO_USER_POOL_ID");
  if (!cognitoClientId) missingCognitoVars.push("VITE_COGNITO_CLIENT_ID");

  let cognitoConfigError: string | null = null;
  if (missingCognitoVars.length > 0) {
    cognitoConfigError = `Missing Cognito configuration: ${missingCognitoVars.join(", ")}.`;
  } else if (
    awsRegion &&
    cognitoUserPoolId &&
    !cognitoUserPoolId.startsWith(`${awsRegion}_`)
  ) {
    cognitoConfigError =
      "VITE_COGNITO_USER_POOL_ID region prefix must match VITE_AWS_REGION.";
  }

  const isCognitoConfigured =
    missingCognitoVars.length === 0 && cognitoConfigError === null;

  return {
    apiBaseUrl,
    awsRegion,
    cognitoUserPoolId,
    cognitoClientId,
    isCognitoConfigured,
    missingCognitoVars,
    cognitoConfigError,
  };
}

export const frontendEnv: FrontendEnvConfig = loadFrontendEnv();
