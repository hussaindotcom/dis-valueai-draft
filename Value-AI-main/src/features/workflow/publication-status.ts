import type { CapabilityOutboxEvent } from "../../lib/platform-api";

export function latestPublicationEvents(events: CapabilityOutboxEvent[]) {
  const seen = new Set<string>();
  return [...events]
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .filter((event) => {
      const key = event.capabilityRef.id ?? event.eventId;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function publicationSuccessMessage(published: number, events: CapabilityOutboxEvent[]) {
  if (published > 0) {
    return `${published} capability revision${published === 1 ? "" : "s"} published`;
  }
  const delivered = latestPublicationEvents(events).filter(
    (event) => event.status === "delivered",
  ).length;
  if (delivered > 0) {
    return `Publication complete — ${delivered} current capability revision${delivered === 1 ? "" : "s"} delivered`;
  }
  return "Publication queue is already clear";
}
