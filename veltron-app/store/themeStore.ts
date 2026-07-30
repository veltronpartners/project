import { create } from 'zustand';

export const THEME_COLOURS: Record<string, string> = {
  gold: '#E3A31D',
  teal: '#0D9488',
  purple: '#7F77DD',
  red: '#EF4444',
};

export const THEME_UNLOCK_RANK: Record<string, string> = {
  gold: 'Recruit',
  teal: 'Lead',
  purple: 'Executive',
  red: 'Legend',
};

export const THEME_RANK_ORDER = ['Recruit', 'Associate', 'Lead', 'Executive', 'Legend'];

const DEFAULT_ACCENT = THEME_COLOURS.gold!;

export function isThemeUnlocked(themeName: string, currentRank: string): boolean {
  const requiredIndex = THEME_RANK_ORDER.indexOf(THEME_UNLOCK_RANK[themeName] ?? 'Recruit');
  const currentIndex = THEME_RANK_ORDER.indexOf(currentRank);
  return currentIndex >= requiredIndex;
}

interface ThemeState {
  theme: string;
  accentColour: string;
  setTheme: (theme: string) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: 'gold',
  accentColour: DEFAULT_ACCENT,
  setTheme: (theme) => set({ theme, accentColour: THEME_COLOURS[theme] ?? DEFAULT_ACCENT }),
}));
