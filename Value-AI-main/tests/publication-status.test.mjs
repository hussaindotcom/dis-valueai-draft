import assert from "node:assert/strict";
import test from "node:test";

import { publicationSuccessMessage } from "../src/features/workflow/publication-status.ts";

const delivered = {
  eventId: "event-1",
  capabilityRef: { id: "valueops.agent.example" },
  status: "delivered",
  createdAt: "2026-11-13T10:00:00Z",
};

test("publication message reports delivery completed by the background worker", () => {
  assert.equal(
    publicationSuccessMessage(0, [delivered]),
    "Publication complete — 1 current capability revision delivered",
  );
});

test("publication message reports an empty queue without saying zero published", () => {
  assert.equal(publicationSuccessMessage(0, []), "Publication queue is already clear");
});
