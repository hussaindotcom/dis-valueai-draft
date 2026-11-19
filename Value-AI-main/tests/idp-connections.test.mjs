import assert from "node:assert/strict";
import test from "node:test";

import { knownIdps } from "../src/lib/idp-connections.ts";

test("Score uses Swagger connection fields instead of deployment choices", () => {
  const score = knownIdps.find((idp) => idp.id === "score");

  assert.equal(score?.root.kind, "fields");
  assert.deepEqual(
    score?.root.kind === "fields" ? score.root.fields.map((field) => field.key) : [],
    ["endpoint_url", "swagger_path", "app_secret"],
  );
});
