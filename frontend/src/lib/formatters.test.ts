import { describe, expect, it } from "vitest";
import { formatTimeWindow } from "./formatters";

describe("formatTimeWindow", () => {
  it("reports when either end of the optional window is missing", () => {
    expect(formatTimeWindow(undefined, undefined)).toBe("Pickup time not set");
    expect(formatTimeWindow("2026-01-01T10:00:00Z", undefined)).toBe(
      "Pickup time not set",
    );
    expect(formatTimeWindow(undefined, "2026-01-01T11:00:00Z")).toBe(
      "Pickup time not set",
    );
  });
});
