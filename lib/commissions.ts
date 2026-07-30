import type { Role } from "@/types";

/** The 5 roles that split deal commissions. Deliberately separate from
 *  ROLE_LABELS in types/index.ts — this feature uses its own display names
 *  (e.g. "Risk & Compliance" instead of "Compliance Officer"). */
export const FOUNDING_STAFF_ROLES: Role[] = [
  "director",
  "cpo",
  "compliance_officer",
  "finance_officer",
  "secretary",
];

export const FOUNDING_ROLE_LABELS: Partial<Record<Role, string>> = {
  director: "Director",
  cpo: "CPO",
  compliance_officer: "Risk & Compliance",
  finance_officer: "Finance",
  secretary: "General Secretary (Executive Office)",
};

export function isFoundingStaff(role: Role): boolean {
  return FOUNDING_STAFF_ROLES.includes(role);
}
