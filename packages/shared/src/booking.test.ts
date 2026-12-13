import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  allowedTargets,
  assertTransition,
  bookingActorFromPermissions,
  canTransition,
} from "./booking";

describe("booking transitions", () => {
  it("lets a customer submit and later approve a quotation", () => {
    assert.equal(canTransition("DRAFT", "SUBMITTED", "customer"), true);
    assert.equal(canTransition("AWAITING_CUSTOMER_APPROVAL", "APPROVED", "customer"), true);
    assert.equal(canTransition("SUBMITTED", "APPROVED", "customer"), false);
  });

  it("blocks providers from approving quotations", () => {
    assert.equal(canTransition("AWAITING_CUSTOMER_APPROVAL", "APPROVED", "provider"), false);
  });

  it("allows the documented field workflow", () => {
    const path = [
      ["SUBMITTED", "QUOTATION_PENDING", "relationship_manager"],
      ["QUOTATION_PENDING", "AWAITING_CUSTOMER_APPROVAL", "relationship_manager"],
      ["AWAITING_CUSTOMER_APPROVAL", "APPROVED", "customer"],
      ["APPROVED", "PROVIDER_ASSIGNED", "admin"],
      ["PROVIDER_ASSIGNED", "SCHEDULED", "provider"],
      ["SCHEDULED", "IN_PROGRESS", "provider"],
      ["IN_PROGRESS", "AWAITING_CUSTOMER_CONFIRMATION", "provider"],
      ["AWAITING_CUSTOMER_CONFIRMATION", "COMPLETED", "customer"],
    ] as const;
    for (const [from, to, actor] of path) {
      assert.doesNotThrow(() => assertTransition(from, to, actor));
    }
  });

  it("does not allow leaving a cancelled booking", () => {
    assert.deepEqual(allowedTargets("CANCELLED", "admin"), []);
  });

  it("lets only an admin close a dispute", () => {
    assert.equal(canTransition("DISPUTED", "COMPLETED", "admin"), true);
    assert.equal(canTransition("DISPUTED", "COMPLETED", "customer"), false);
  });

  it("derives the actor from permissions rather than a job title", () => {
    assert.equal(bookingActorFromPermissions(["bookings.read.all"]), "admin");
    assert.equal(bookingActorFromPermissions(["bookings.transition.staff"]), "relationship_manager");
    assert.equal(bookingActorFromPermissions(["bookings.transition.provider"]), "provider");
    assert.equal(bookingActorFromPermissions(["bookings.transition.customer"]), "customer");
  });
});
