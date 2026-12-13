import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { channelsForEvent } from "./notifications";

const prefs = {
  emailEnabled: true,
  smsEnabled: false,
  whatsappEnabled: true,
  pushEnabled: false,
  inAppEnabled: true,
  disabledEvents: ["BOOKING_CREATED"],
};

describe("notification channels", () => {
  it("mutes a non-essential event the customer disabled", () => {
    assert.deepEqual(channelsForEvent("BOOKING_CREATED", prefs), []);
  });

  it("keeps essential emergency alerts even when in-app is off", () => {
    const channels = channelsForEvent("EMERGENCY_RAISED", { ...prefs, inAppEnabled: false, disabledEvents: ["EMERGENCY_RAISED"] });
    assert.ok(channels.includes("IN_APP"));
    assert.ok(channels.includes("EMAIL"));
    assert.equal(channels.includes("SMS"), false);
  });
});
