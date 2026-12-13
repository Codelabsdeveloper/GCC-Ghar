import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { zonedLocalToUtc } from "./time";

describe("time zones", () => {
  it("converts India local time to UTC", () => {
    const utc = zonedLocalToUtc("2026-01-15", "10:00", "Asia/Kolkata");
    assert.equal(utc.toISOString(), "2026-01-15T04:30:00.000Z");
  });

  it("converts Dubai local time to UTC", () => {
    const utc = zonedLocalToUtc("2026-01-15", "10:00", "Asia/Dubai");
    assert.equal(utc.toISOString(), "2026-01-15T06:00:00.000Z");
  });
});
