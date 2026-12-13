import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fromMinor, proratedCreditMinor, quoteTotals, toMinor } from "./money";

describe("money", () => {
  it("converts rupees without floating point drift", () => {
    assert.equal(toMinor("1499.50"), 149950);
    assert.equal(fromMinor(149950), "1499.50");
    assert.equal(toMinor("10.1"), 1010);
  });

  it("applies tax in minor units", () => {
    assert.deepEqual(quoteTotals([{ quantity: 2, unitPrice: "100.00" }], 18), {
      subtotal: "200.00",
      tax: "36.00",
      total: "236.00",
    });
  });

  it("credits unused subscription time", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    const end = new Date("2026-01-31T00:00:00Z");
    const midway = new Date("2026-01-16T00:00:00Z");
    const credit = proratedCreditMinor(300000, start, end, midway);
    assert.ok(credit > 140000 && credit < 160000);
  });
});
