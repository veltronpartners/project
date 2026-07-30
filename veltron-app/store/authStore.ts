import { create } from 'zustand';

type Role =
  | 'director'
  | 'veltron_lead'
  | 'partnerships_officer'
  | 'finance_officer'
  | 'cpo'
  | 'compliance_officer'
  | 'secretary'
  | 'staff';

interface AuthState {
  userId: string | null;
  role: Role | null;
  staffId: string | null;
  isAuthenticated: boolean;
  setAuth: (userId: string, role: Role, staffId: string) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  userId: null,
  role: null,
  staffId: null,
  isAuthenticated: false,
  setAuth: (userId, role, staffId) => set({ userId, role, staffId, isAuthenticated: true }),
  clearAuth: () => set({ userId: null, role: null, staffId: null, isAuthenticated: false }),
}));
