import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Slot, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import OfflineBanner from '../components/OfflineBanner';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { useSettingsStore } from '../store/settingsStore';
import { usePresenceStore } from '../store/presenceStore';
import { useThemeStore } from '../store/themeStore';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const { isAuthenticated, setAuth, clearAuth } = useAuthStore();

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        const [{ data: userRow }, { data: profile }] = await Promise.all([
          supabase.from('users').select('role, staff_id').eq('id', session.user.id).single(),
          supabase
            .from('staff_profiles')
            .select(
              'font_size_pref, dark_mode, notify_push, notify_chat, notify_email, show_read_receipts, show_online_status, theme'
            )
            .eq('user_id', session.user.id)
            .single(),
        ]);
        if (userRow && profile) {
          setAuth(session.user.id, userRow.role, userRow.staff_id);
          const settings = useSettingsStore.getState();
          settings.setFontSize(profile.font_size_pref);
          settings.setDarkMode(profile.dark_mode);
          settings.setNotifyPush(profile.notify_push);
          settings.setNotifyChat(profile.notify_chat);
          settings.setNotifyEmail(profile.notify_email);
          settings.setShowReadReceipts(profile.show_read_receipts);
          settings.setShowOnlineStatus(profile.show_online_status);
          useThemeStore.getState().setTheme(profile.theme);
          usePresenceStore.getState().init(session.user.id);
        }
      } else {
        clearAuth();
      }
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        clearAuth();
        usePresenceStore.getState().teardown();
        router.replace('/(auth)/login');
      }
    });
  }, []);

  useEffect(() => {
    const inAuth = segments[0] === '(auth)';
    if (!isAuthenticated && !inAuth) router.replace('/(auth)/login');
    if (isAuthenticated && inAuth) router.replace('/(tabs)/home');
  }, [isAuthenticated, segments]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Slot />
        <OfflineBanner />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
