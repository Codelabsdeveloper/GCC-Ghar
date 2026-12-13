import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NAV, PERMISSIONS, ROLE_DEFINITIONS, homeFor, portalsFor, visibleNav } from "./rbac";

const codes = new Set(PERMISSIONS.map((item) => item.code));

describe("role catalogue", () => {
  it("only grants permissions that exist", () => {
    for (const role of ROLE_DEFINITIONS) {
      for (const permission of role.permissions) {
        assert.equal(codes.has(permission), true, `${role.code} -> ${permission}`);
      }
    }
  });

  it("does not give medical-record access to any default role", () => {
    for (const role of ROLE_DEFINITIONS) {
      assert.equal(role.permissions.includes("family.medical.read"), false, role.code);
    }
  });

  it("sends each role to its own portal", () => {
    const admin = ROLE_DEFINITIONS.find((role) => role.code === "ADMIN")!.permissions;
    const manager = ROLE_DEFINITIONS.find((role) => role.code === "RELATIONSHIP_MANAGER")!.permissions;
    const provider = ROLE_DEFINITIONS.find((role) => role.code === "PROVIDER")!.permissions;
    const customer = ROLE_DEFINITIONS.find((role) => role.code === "CUSTOMER")!.permissions;
    assert.equal(homeFor(admin), "/admin");
    assert.equal(homeFor(manager), "/manage");
    assert.equal(homeFor(provider), "/provider");
    assert.equal(homeFor(customer), "/app");
    assert.deepEqual(portalsFor(manager), ["manager"]);
  });

  it("hides configuration from operations", () => {
    const operations = ROLE_DEFINITIONS.find((role) => role.code === "OPERATIONS")!.permissions;
    const labels = visibleNav("admin", operations).map((item) => item.href);
    assert.equal(labels.includes("/admin/settings"), false);
    assert.equal(labels.includes("/admin/audit"), false);
    assert.equal(labels.includes("/admin"), true);
  });

  it("points navigation at known permissions", () => {
    for (const items of Object.values(NAV)) {
      for (const item of items) {
        for (const permission of item.anyPermissions) {
          assert.equal(codes.has(permission), true, item.href);
        }
      }
    }
  });
});
