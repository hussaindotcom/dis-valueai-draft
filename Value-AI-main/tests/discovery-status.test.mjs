import assert from "node:assert/strict";
import test from "node:test";

import { completedDiscoveryResult } from "../src/lib/discovery-status.ts";

test("discovery reconciliation ignores the run that existed before the request", () => {
  assert.equal(
    completedDiscoveryResult(
      {
        capability_count: 10,
        last_error: null,
        latest_discovery: { id: "old-run", status: "succeeded" },
      },
      "old-run",
    ),
    null,
  );
});

test("discovery reconciliation accepts a later successful backend run", () => {
  assert.deepEqual(
    completedDiscoveryResult(
      {
        capability_count: 100,
        last_error: null,
        latest_discovery: { id: "new-run", status: "succeeded" },
      },
      "old-run",
    ),
    { success: true, message: "Discovery completed with 100 capabilities." },
  );
});
