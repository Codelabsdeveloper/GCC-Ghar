export const PRIVACY_POLICY_VERSION = "2026-04";

export const EMERGENCY_DISCLAIMER =
  "This platform coordinates private assistance. It is not a replacement for public emergency services. If someone is in immediate danger, contact local emergency numbers first.";

export type MedicalInfo = {
  conditions?: string[];
  allergies?: string[];
  medications?: { name: string; dosage?: string; schedule?: string }[];
  notes?: string;
  bloodGroup?: string;
};

export type FamilyVisibility = "owner" | "assigned" | "admin" | "medical_officer";

export type FamilyRecord = {
  id: string;
  fullName: string;
  relationship: string;
  preferredHospital: string | null;
  doctorName: string | null;
  doctorPhone: string | null;
  doctorSpecialty: string | null;
  medicalInfo: MedicalInfo | null;
  medicalConsent: boolean;
};

export function presentFamilyMember<T extends FamilyRecord>(member: T, viewer: FamilyVisibility): T {
  if (viewer === "owner" || viewer === "medical_officer") return member;
  if (viewer === "assigned" && member.medicalConsent) return member;
  return {
    ...member,
    medicalInfo: null,
  };
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "\"":
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

export function renderTemplate(template: string, vars: Record<string, string>, html: boolean): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const value = vars[key] ?? "";
    return html ? escapeHtml(value) : value;
  });
}
