import type { UserRole } from "@/types";

const COGNITO_ROLES = new Set(["donor", "ngo", "courier", "admin"]);

export function roleFromCognitoGroups(groups: unknown): UserRole | null {
  if (!Array.isArray(groups)) return null;

  const roles = groups.filter(
    (group): group is UserRole =>
      typeof group === "string" && COGNITO_ROLES.has(group),
  );

  return roles.length === 1 ? roles[0] : null;
}

export function workspacePathForRole(role: UserRole) {
  switch (role) {
    case "donor":
      return "/donor";
    case "ngo":
      return "/ngo";
    case "courier":
      return "/volunteer";
    case "admin":
      return "/admin";
  }
}
