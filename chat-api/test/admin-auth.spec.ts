import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertAdminTokenConfigured, isValidAdminAuthorization } from "../src/admin-auth.guard";

describe("admin bearer authentication", () => {
  const token = "a".repeat(48);

  it("accepts only the exact configured bearer token", () => {
    assert.equal(isValidAdminAuthorization(`Bearer ${token}`, token), true);
    assert.equal(isValidAdminAuthorization(`Bearer ${"b".repeat(48)}`, token), false);
    assert.equal(isValidAdminAuthorization(token, token), false);
    assert.equal(isValidAdminAuthorization(`Bearer ${token} trailing`, token), false);
    assert.equal(isValidAdminAuthorization(`Bearer ${token}`, "short"), false);
    assert.equal(isValidAdminAuthorization(undefined, token), false);
  });

  it("requires a long token before the admin server can start", () => {
    assert.doesNotThrow(() => assertAdminTokenConfigured({ ADMIN_API_TOKEN: token } as NodeJS.ProcessEnv));
    assert.throws(
      () => assertAdminTokenConfigured({ ADMIN_API_TOKEN: "short" } as NodeJS.ProcessEnv),
      /at least 32 characters/u
    );
  });
});
