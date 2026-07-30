import { create } from 'zustand';

interface UserProfile {
  id: string;
  fullName: string;
  shortName: string | null;
  staffId: string | null;
  avatarUrl: string | null;
  avatarBg: string;
  avatarFg: string;
  emailAddress: string | null;
  phoneNumber: string | null;
  xpTotal: number;
  rank: string;
  streakCurrent: number;
  streakBest: number;
}

interface UserState {
  profile: UserProfile | null;
  setProfile: (profile: UserProfile) => void;
  clearProfile: () => void;
}

export const useUserStore = create<UserState>((set) => ({
  profile: null,
  setProfile: (profile) => set({ profile }),
  clearProfile: () => set({ profile: null }),
}));
