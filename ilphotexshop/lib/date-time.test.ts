import assert from "node:assert/strict";
import test from "node:test";
import { dateTimeInputToIso, dateToDateTimeInput } from "./date-time";

test("converts scheduled wall time using the selected timezone", () => {
  const instant = dateTimeInputToIso("2030-01-15T12:30", "Africa/Kigali");
  assert.equal(instant, "2030-01-15T10:30:00.000Z");
  assert.equal(dateToDateTimeInput(instant!, "Africa/Kigali"), "2030-01-15T12:30");
});

test("rejects nonexistent local times during a daylight-saving transition", () => {
  assert.equal(
    dateTimeInputToIso("2030-03-10T02:30", "America/New_York"),
    null,
  );
});

test("chooses the earlier instant for an ambiguous local time", () => {
  assert.equal(
    dateTimeInputToIso("2030-11-03T01:30", "America/New_York"),
    "2030-11-03T05:30:00.000Z",
  );
});
