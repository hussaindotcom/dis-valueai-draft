import { useQuery } from "@tanstack/react-query";

import { platformApi } from "@/lib/platform-api";

export { getAuthenticatedUserDisplayName } from "@/auth/user";

export function useAuthenticatedUser() {
  return useQuery({
    queryKey: ["authenticated-user"],
    queryFn: platformApi.getCurrentUser,
    retry: 1,
    staleTime: 5 * 60 * 1000,
  });
}
