import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertUpload, detectAllowedFile } from "./files";

describe("uploads", () => {
  it("recognises jpeg, png, and pdf signatures", () => {
    assert.equal(detectAllowedFile(Uint8Array.from([0xff, 0xd8, 0xff, 0x00])), "image/jpeg");
    assert.equal(
      detectAllowedFile(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
      "image/png",
    );
    assert.equal(detectAllowedFile(Uint8Array.from(Buffer.from("%PDF-1.7"))), "application/pdf");
  });

  it("rejects a renamed executable", () => {
    assert.throws(() => assertUpload(Uint8Array.from(Buffer.from("MZ executable"))), /JPG, PNG, WEBP, or PDF/);
  });
});
