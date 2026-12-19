import { describe, expect, it } from "vitest";
import {
  getRecoveryConfirmationError,
  isRecoveryAccountUnavailable,
} from "./recovery-errors";

describe("Cognito recovery error handling", () => {
  it("recognizes missing accounts without depending on provider message text", () => {
    const error = Object.assign(new Error(""), {
      name: "UserNotFoundException",
    });

    expect(isRecoveryAccountUnavailable(error)).toBe(true);
    expect(isRecoveryAccountUnavailable(new Error("network unavailable"))).toBe(
      false,
    );
  });

  it("uses the same confirmation message for account and code errors", () => {
    const missingAccount = Object.assign(new Error("unknown user"), {
      name: "UserNotFoundException",
    });
    const badCode = Object.assign(new Error("incorrect code"), {
      name: "CodeMismatchException",
    });

    expect(getRecoveryConfirmationError(missingAccount)).toBe(
      getRecoveryConfirmationError(badCode),
    );
  });
});
