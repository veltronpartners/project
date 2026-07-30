export const ROLE_LABELS: Record<string, string> = {
  director: 'Director',
  veltron_lead: 'Veltron Lead',
  partnerships_officer: 'Partnerships Officer',
  finance_officer: 'Finance Officer',
  cpo: 'CPO',
  compliance_officer: 'Compliance Officer',
  secretary: 'Secretary',
  staff: 'Staff',
};

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

export const DEPARTMENTS = ['All', 'Leadership', 'Ventures', 'Finance', 'HR', 'Compliance'] as const;
export type Department = (typeof DEPARTMENTS)[number];

export function departmentForRole(role: string): Department {
  switch (role) {
    case 'director':
    case 'partnerships_officer':
      return 'Leadership';
    case 'veltron_lead':
      return 'Ventures';
    case 'finance_officer':
      return 'Finance';
    case 'cpo':
      return 'HR';
    case 'compliance_officer':
    case 'secretary':
      return 'Compliance';
    default:
      return 'Leadership';
  }
}
