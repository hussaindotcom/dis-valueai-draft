import type { AuthenticatedUser } from "@/lib/platform-api";

export function hasPermission(user: AuthenticatedUser | undefined, permission: string): boolean {
  return Boolean(user?.permissions?.includes("*") || user?.permissions?.includes(permission));
}

export function isViewerOnly(user: AuthenticatedUser | undefined): boolean {
  const roles = user?.roles ?? [];
  return roles.includes("viewer") && !roles.includes("admin") && !roles.includes("dev");
}

export function hasAnyPermission(
  user: AuthenticatedUser | undefined,
  ...permissions: string[]
): boolean {
  return permissions.some((permission) => hasPermission(user, permission));
}

export function canRequestWorkflowPublish(user: AuthenticatedUser | undefined): boolean {
  return hasPermission(user, "workflow:publish:request") || user?.roles?.includes("dev") === true;
}
