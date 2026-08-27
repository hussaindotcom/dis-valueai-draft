import { useQuery } from "@tanstack/react-query";

import { type AuthenticatedUser, platformApi } from "@/lib/platform-api";

export function getAuthenticatedUserDisplayName(user?: AuthenticatedUser): string {
  return (
    user?.first_name?.trim() ||
    user?.given_name?.trim() ||
    user?.username?.trim() ||
    user?.email?.trim() ||
    "User"
  );
}

export function useAuthenticatedUser() {
  return useQuery({
    queryKey: ["authenticated-user"],
    queryFn: platformApi.getCurrentUser,
    retry: 1,
    staleTime: 5 * 60 * 1000,
  });
}
