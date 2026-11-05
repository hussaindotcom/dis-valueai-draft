import type { AuthenticatedUser } from "@/lib/platform-api";

export function hasPermission(user: AuthenticatedUser | undefined, permission: string): boolean {
  return Boolean(user?.permissions?.includes("*") || user?.permissions?.includes(permission));
}

export function hasAnyPermission(
  user: AuthenticatedUser | undefined,
  ...permissions: string[]
): boolean {
  return permissions.some((permission) => hasPermission(user, permission));
}
