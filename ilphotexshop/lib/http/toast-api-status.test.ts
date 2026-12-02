import assert from "node:assert/strict";
import test from "node:test";
import { shouldReportApiActionStatus } from "./toast-api-status";

const origin = "http://localhost:3000";

test("reports same-origin API mutations", () => {
  assert.equal(
    shouldReportApiActionStatus("PATCH", "/api/account/profile", origin),
    true,
  );
  assert.equal(
    shouldReportApiActionStatus("POST", "http://localhost:3000/api/orders", origin),
    true,
  );
});

test("ignores reads, external requests, and background telemetry", () => {
  assert.equal(
    shouldReportApiActionStatus("GET", "/api/account/profile", origin),
    false,
  );
  assert.equal(
    shouldReportApiActionStatus("POST", "https://example.com/api/orders", origin),
    false,
  );
  assert.equal(
    shouldReportApiActionStatus("POST", "/api/analytics/visit", origin),
    false,
  );
  assert.equal(
    shouldReportApiActionStatus("POST", "/api/products/item/view", origin),
    false,
  );
  assert.equal(
    shouldReportApiActionStatus("POST", "/api/merchant/messages/id/typing", origin),
    false,
  );
});
