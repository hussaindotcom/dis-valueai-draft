import assert from "node:assert/strict";
import test from "node:test";

import {
  sanitizeConfiguration,
  validateParameter,
  validateProviderConfiguration,
} from "../src/features/workflow/parameter-utils.ts";

test("workflow validation rejects malformed external inputs", () => {
  assert.equal(
    validateParameter({ label: "Endpoint", type: "url" }, "file:///etc/passwd"),
    "Endpoint must be a valid HTTP or HTTPS URL.",
  );
  assert.equal(
    validateParameter({ label: "Payload", type: "json-object" }, "[]"),
    "Payload must be a valid JSON object.",
  );
});

test("workflow validation ignores required values supplied by an input binding", () => {
  const provider = {
    parameters: [{ id: "database", label: "Database", type: "text", required: true }],
  };

  assert.deepEqual(validateProviderConfiguration(provider, {}, new Set(["database"])), {});
});

test("workflow sanitization drops unknown and raw credential-shaped fields", () => {
  const provider = {
    parameters: [
      { id: "region", label: "Region", type: "text" },
      { id: "api_key", label: "API key", type: "text" },
    ],
  };

  assert.deepEqual(
    sanitizeConfiguration(provider, {
      region: "us-east-1",
      api_key: "must-not-persist",
      undeclared: "must-not-persist",
    }),
    { region: "us-east-1" },
  );
});
