import type { AuthenticatedUser } from "../lib/platform-api";

export function getAuthenticatedUserDisplayName(user?: AuthenticatedUser): string {
  return (
    user?.first_name?.trim() ||
    user?.given_name?.trim() ||
    user?.username?.trim() ||
    user?.email?.trim() ||
    "User"
  );
}
