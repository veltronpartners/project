import { create } from 'zustand';
import { FONT_SIZES } from '../constants/theme';

type FontSizePref = 'sm' | 'md' | 'lg' | 'xl';

interface SettingsState {
  fontSizePref: FontSizePref;
  darkMode: boolean;
  notifyPush: boolean;
  notifyChat: boolean;
  notifyEmail: boolean;
  showReadReceipts: boolean;
  showOnlineStatus: boolean;
  setFontSize: (pref: FontSizePref) => void;
  setDarkMode: (val: boolean) => void;
  setNotifyPush: (val: boolean) => void;
  setNotifyChat: (val: boolean) => void;
  setNotifyEmail: (val: boolean) => void;
  setShowReadReceipts: (val: boolean) => void;
  setShowOnlineStatus: (val: boolean) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  fontSizePref: 'md',
  darkMode: false,
  notifyPush: true,
  notifyChat: true,
  notifyEmail: true,
  showReadReceipts: true,
  showOnlineStatus: true,
  setFontSize: (pref) => set({ fontSizePref: pref }),
  setDarkMode: (val) => set({ darkMode: val }),
  setNotifyPush: (val) => set({ notifyPush: val }),
  setNotifyChat: (val) => set({ notifyChat: val }),
  setNotifyEmail: (val) => set({ notifyEmail: val }),
  setShowReadReceipts: (val) => set({ showReadReceipts: val }),
  setShowOnlineStatus: (val) => set({ showOnlineStatus: val }),
}));

export function useFontSize() {
  const pref = useSettingsStore((s) => s.fontSizePref);
  return FONT_SIZES[pref];
}
