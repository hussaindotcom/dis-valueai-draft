import assert from "node:assert/strict";
import test from "node:test";

import { getAuthenticatedUserDisplayName } from "../src/auth/user.ts";

test("authenticated user display name uses safe identity fallbacks", () => {
  assert.equal(
    getAuthenticatedUserDisplayName({ first_name: "  ", username: "orchestra.user" }),
    "orchestra.user",
  );
  assert.equal(getAuthenticatedUserDisplayName({ email: "user@example.com" }), "user@example.com");
  assert.equal(getAuthenticatedUserDisplayName(), "User");
});
