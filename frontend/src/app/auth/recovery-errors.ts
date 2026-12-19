function errorName(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    typeof error.name === "string"
  ) {
    return error.name;
  }
  return null;
}

export function isRecoveryAccountUnavailable(error: unknown): boolean {
  const name = errorName(error);
  return name === "UserNotFoundException" || name === "UserNotFound";
}

export function getRecoveryConfirmationError(error: unknown): string {
  const name = errorName(error);
  if (
    name === "UserNotFoundException" ||
    name === "UserNotFound" ||
    name === "CodeMismatchException" ||
    name === "ExpiredCodeException" ||
    name === "NotAuthorizedException"
  ) {
    return "The recovery code could not be verified. Check it or request a new one.";
  }

  if (error instanceof Error) return error.message;
  return "The request could not be completed. Try again or contact your coordinator.";
}
