import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { redact } from "../src/common/redact";

describe("redact", () => {
  it("removes secrets nested in objects", () => {
    const value = redact({ user: { email: "a@b.c", password: "secret", medicalInfo: { notes: "private" } } });
    assert.deepEqual(value, { user: { email: "a@b.c", password: "[redacted]", medicalInfo: "[redacted]" } });
  });
});
