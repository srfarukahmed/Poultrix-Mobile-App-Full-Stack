import { test } from "node:test";
import assert from "node:assert/strict";
import { formatClock } from "../src/shared/utils/dateTime.ts";
test("12-hour clock handles midnight, noon, location and Bengali digits with AM/PM", () => {
  assert.equal(
    formatClock(Date.parse("2026-11-12T00:00:00Z"), "UTC", "en"),
    "12:00:00 AM",
  );
  assert.equal(
    formatClock(Date.parse("2026-11-12T12:00:00Z"), "UTC", "en"),
    "12:00:00 PM",
  );
  assert.equal(
    formatClock(Date.parse("2026-11-12T13:30:00Z"), "Asia/Dhaka", "en"),
    "07:30:00 PM",
  );
  assert.equal(
    formatClock(Date.parse("2026-11-12T13:30:00Z"), "Asia/Dhaka", "bn"),
    "০৭:৩০:০০ PM",
  );
  assert.match(
    formatClock(Date.now(), "invalid-zone", "en"),
    /\d{2}:\d{2}:\d{2} (AM|PM)$/,
  );
});
