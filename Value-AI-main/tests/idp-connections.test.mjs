import assert from "node:assert/strict";
import test from "node:test";

import { customIdpOptions, knownIdps } from "../src/lib/idp-connections.ts";

test("Score supports A2A and Swagger without deployment choices", () => {
  const score = knownIdps.find((idp) => idp.id === "score");

  assert.equal(score?.root.kind, "choice");
  assert.deepEqual(
    score?.root.kind === "choice" ? score.root.options.map((option) => option.id) : [],
    ["a2a", "swagger"],
  );
});

test("Custom IDPs include the generic Orchestra provider API contract", () => {
  const provider = customIdpOptions.find((option) => option.id === "provider_api");

  assert.equal(
    knownIdps.some((idp) => idp.id === "valueops"),
    false,
  );
  assert.equal(provider?.name, "Provider API Connection");
  assert.deepEqual(
    provider?.fields.map((field) => field.key),
    ["display_name", "endpoint_url", "api_key"],
  );
});
