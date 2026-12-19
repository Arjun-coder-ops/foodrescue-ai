import { describe, expect, it } from "vitest";
import { roleFromCognitoGroups, workspacePathForRole } from "./access";

describe("roleFromCognitoGroups", () => {
  it("accepts a single role assigned through Cognito groups", () => {
    expect(roleFromCognitoGroups(["ngo"])).toBe("ngo");
  });

  it("rejects missing, unknown, or ambiguous role claims", () => {
    expect(roleFromCognitoGroups(undefined)).toBeNull();
    expect(roleFromCognitoGroups(["partner"])).toBeNull();
    expect(roleFromCognitoGroups(["donor", "admin"])).toBeNull();
  });
});

describe("workspacePathForRole", () => {
  it("routes each trusted role to its own workspace", () => {
    expect(workspacePathForRole("donor")).toBe("/donor");
    expect(workspacePathForRole("ngo")).toBe("/ngo");
    expect(workspacePathForRole("courier")).toBe("/volunteer");
    expect(workspacePathForRole("admin")).toBe("/admin");
  });
});
