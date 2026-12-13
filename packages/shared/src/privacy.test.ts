import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { presentFamilyMember, renderTemplate } from "./privacy";

const member = {
  id: "1",
  fullName: "Lakshmi Rao",
  relationship: "PARENT",
  preferredHospital: "Manipal",
  doctorName: "Dr Shah",
  doctorPhone: "+918012345678",
  doctorSpecialty: "Cardiology",
  medicalInfo: { conditions: ["Hypertension"] },
  medicalConsent: false,
};

describe("family privacy", () => {
  it("hides medical details from an assigned manager without consent", () => {
    const view = presentFamilyMember(member, "assigned");
    assert.equal(view.medicalInfo, null);
    assert.equal(view.doctorName, "Dr Shah");
  });

  it("shows medical details to the owner and after consent", () => {
    assert.deepEqual(presentFamilyMember(member, "owner").medicalInfo, member.medicalInfo);
    assert.deepEqual(presentFamilyMember({ ...member, medicalConsent: true }, "assigned").medicalInfo, member.medicalInfo);
  });

  it("escapes template values for email", () => {
    const rendered = renderTemplate("Hello {{name}}", { name: "<script>" }, true);
    assert.equal(rendered, "Hello &lt;script&gt;");
  });
});
