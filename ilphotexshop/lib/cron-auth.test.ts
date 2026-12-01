import assert from "node:assert/strict";
import test from "node:test";
import { isCronRequestAuthorized, isCronSecretConfigured } from "./cron-auth";

test("requires a cron secret with at least 32 characters", () => {
  const previousSecret = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    assert.equal(isCronSecretConfigured(), false);
    process.env.CRON_SECRET = "short";
    assert.equal(isCronSecretConfigured(), false);
    process.env.CRON_SECRET = "a".repeat(32);
    assert.equal(isCronSecretConfigured(), true);
  } finally {
    if (previousSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previousSecret;
  }
});

test("authorizes only an exact bearer cron secret", () => {
  const previousSecret = process.env.CRON_SECRET;
  try {
    process.env.CRON_SECRET = "c".repeat(32);
    assert.equal(
      isCronRequestAuthorized(
        new Request("https://example.test", {
          headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
        }),
      ),
      true,
    );
    assert.equal(
      isCronRequestAuthorized(
        new Request("https://example.test", {
          headers: { authorization: `Bearer ${"d".repeat(32)}` },
        }),
      ),
      false,
    );
    assert.equal(
      isCronRequestAuthorized(new Request("https://example.test")),
      false,
    );
  } finally {
    if (previousSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previousSecret;
  }
});
