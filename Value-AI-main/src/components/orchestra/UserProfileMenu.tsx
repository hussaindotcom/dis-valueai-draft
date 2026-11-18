import { LogOut } from "lucide-react";
import { useState } from "react";

import { getKeycloak } from "@/auth/keycloak";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getAuthenticatedUserDisplayName,
  useAuthenticatedUser,
} from "@/hooks/use-authenticated-user";
import { workflowService } from "@/features/workflow/workflow-service";

export function UserProfileMenu() {
  const [loggingOut, setLoggingOut] = useState(false);
  const { data: user, isLoading } = useAuthenticatedUser();
  const displayName = isLoading ? "Loading user…" : getAuthenticatedUserDisplayName(user);
  const initial = isLoading ? "…" : displayName.charAt(0).toUpperCase() || "?";
  const email = user?.email?.trim() || "Email unavailable";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      workflowService.startNew();
    } catch (error) {
      console.error("Workflow draft cleanup failed before logout:", error);
    }
    try {
      await getKeycloak().logout({ redirectUri: window.location.origin });
    } catch (error) {
      console.error("Keycloak logout failed:", error);
      setLoggingOut(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="rounded-full outline-none transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label={`Open profile menu for ${displayName}`}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-raised mono text-xs font-semibold text-foreground">
            {initial}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-64 border-border bg-popover text-popover-foreground"
      >
        <DropdownMenuLabel className="min-w-0 py-2 font-normal">
          <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-border" />
        <DropdownMenuItem
          disabled={loggingOut}
          onSelect={() => void handleLogout()}
          className="cursor-pointer"
        >
          <LogOut className="size-4" />
          {loggingOut ? "Logging out…" : "Logout"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
