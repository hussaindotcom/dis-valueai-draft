export type DiscoveryStatusSnapshot = {
  capability_count: number;
  last_error: string | null;
  latest_discovery: { id: string; status: string } | null;
};

export function completedDiscoveryResult(
  status: DiscoveryStatusSnapshot | null,
  previousRunId?: string,
): { success: boolean; message: string } | null {
  const latest = status?.latest_discovery;
  if (!latest || latest.id === previousRunId) return null;
  if (["succeeded", "published"].includes(latest.status)) {
    return {
      success: true,
      message: `Discovery completed with ${status.capability_count} capabilities.`,
    };
  }
  if (latest.status === "failed") {
    return { success: false, message: status.last_error ?? "Capability discovery failed." };
  }
  return null;
}
