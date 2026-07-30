import { useEffect, useState } from 'react';
import { View, Text, Pressable, Switch, ScrollView, Modal, StyleSheet, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useThemeStore, THEME_COLOURS, THEME_UNLOCK_RANK, isThemeUnlocked } from '../../store/themeStore';
import { roleLabel } from '../../lib/roles';
import { rankColour } from '../../lib/rank';
import StaffAvatar from '../../components/StaffAvatar';
import LoadingSpinner from '../../components/LoadingSpinner';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

const THEME_NAMES = Object.keys(THEME_COLOURS);

interface ProfileData {
  fullName: string;
  avatarUrl: string | null;
  avatarBg: string;
  avatarFg: string;
  rank: string;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { userId, role, staffId, clearAuth } = useAuthStore();
  const { darkMode, setDarkMode, notifyPush, setNotifyPush } = useSettingsStore();
  const { theme, accentColour, setTheme } = useThemeStore();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);

  useEffect(() => {
    if (!userId) return;

    let timer: ReturnType<typeof setInterval> | undefined;

    function load() {
      Promise.all([
        supabase.from('users').select('full_name, avatar_url').eq('id', userId).single(),
        supabase.from('staff_profiles').select('avatar_bg, avatar_fg, rank').eq('user_id', userId).single(),
      ]).then(([{ data: userRow }, { data: profileRow }]) => {
        if (userRow && profileRow) {
          setProfileMissing(false);
          setProfile({
            fullName: userRow.full_name,
            avatarUrl: userRow.avatar_url,
            avatarBg: profileRow.avatar_bg,
            avatarFg: profileRow.avatar_fg,
            rank: profileRow.rank,
          });
          if (timer) clearInterval(timer);
        } else {
          setProfileMissing(true);
        }
      });
    }

    load();
    timer = setInterval(load, 3000);
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [userId]);

  async function toggleDarkMode(value: boolean) {
    setDarkMode(value);
    if (userId) {
      await supabase.from('staff_profiles').update({ dark_mode: value }).eq('user_id', userId);
    }
  }

  async function toggleNotifyPush(value: boolean) {
    setNotifyPush(value);
    if (userId) {
      await supabase.from('staff_profiles').update({ notify_push: value }).eq('user_id', userId);
    }
  }

  async function handleSelectTheme(themeName: string) {
    if (!userId || !profile || !isThemeUnlocked(themeName, profile.rank)) return;
    setTheme(themeName);
    setShowThemePicker(false);
    await supabase.from('staff_profiles').update({ theme: themeName }).eq('user_id', userId);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    clearAuth();
    router.replace('/(auth)/login');
  }

  if (!userId || !profile) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <LoadingSpinner />
        {profileMissing && <Text style={styles.loadingText}>Setting up your profile…</Text>}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroCard}>
          <View style={[styles.heroAvatarRing, { borderColor: accentColour }]}>
            <StaffAvatar userId={userId} size={64} avatarUrl={profile.avatarUrl} avatarBg={profile.avatarBg} avatarFg={profile.avatarFg} name={profile.fullName} />
          </View>
          <Text style={styles.heroName}>{profile.fullName}</Text>
          <Text style={styles.heroRole}>{role ? roleLabel(role) : ''}</Text>
          {staffId && <Text style={styles.heroStaffId}>{staffId}</Text>}
          <View style={[styles.rankChip, { backgroundColor: rankColour(profile.rank) }]}>
            <Text style={styles.rankChipText}>{profile.rank}</Text>
          </View>
        </View>

        {role === 'director' && (
          <View style={styles.section}>
            <Pressable style={styles.row} onPress={() => Linking.openURL('https://staff.veltronpartners.com/hr/staff')}>
              <Text style={styles.rowLabel}>Manage team</Text>
              <Text style={styles.rowChevron}>›</Text>
            </Pressable>
            <Pressable style={styles.row} onPress={() => router.push('/broadcast')}>
              <Text style={styles.rowLabel}>CEO broadcasts</Text>
              <Text style={styles.rowChevron}>›</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.section}>
          <Pressable style={styles.row} onPress={() => router.push('/wrap')}>
            <Text style={styles.rowLabel}>Your month in Veltron</Text>
            <Text style={styles.rowChevron}>›</Text>
          </Pressable>
        </View>

        {(role === 'director' || role === 'partnerships_officer') && (
          <View style={styles.section}>
            <Pressable style={styles.row} onPress={() => router.push('/payments')}>
              <Text style={styles.rowLabel}>Partner onboarding payment</Text>
              <Text style={styles.rowChevron}>›</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Notifications</Text>
            <Switch value={notifyPush} onValueChange={toggleNotifyPush} trackColor={{ true: accentColour }} />
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Dark mode</Text>
            <Switch value={darkMode} onValueChange={toggleDarkMode} trackColor={{ true: accentColour }} />
          </View>
          <Pressable style={styles.row} onPress={() => router.push('/settings')}>
            <Text style={styles.rowLabel}>Text size</Text>
            <Text style={styles.rowChevron}>›</Text>
          </Pressable>
          <Pressable style={styles.row} onPress={() => router.push('/id-card')}>
            <Text style={styles.rowLabel}>Staff ID card</Text>
            <Text style={styles.rowChevron}>›</Text>
          </Pressable>
          <Pressable style={styles.row} onPress={() => setShowThemePicker(true)}>
            <Text style={styles.rowLabel}>Theme</Text>
            <View style={styles.themeRowRight}>
              <View style={[styles.themeChipDot, { backgroundColor: accentColour }]} />
              <Text style={styles.themeChipLabel}>{theme}</Text>
              <Text style={styles.rowChevron}>›</Text>
            </View>
          </Pressable>
          <Pressable style={styles.row} onPress={handleSignOut}>
            <Text style={[styles.rowLabel, styles.signOutLabel]}>Sign out</Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal visible={showThemePicker} transparent animationType="slide" onRequestClose={() => setShowThemePicker(false)}>
        <View style={styles.sheetOverlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Choose a theme</Text>
            {THEME_NAMES.map((themeName) => {
              const unlocked = isThemeUnlocked(themeName, profile.rank);
              const selected = themeName === theme;
              return (
                <Pressable
                  key={themeName}
                  style={[styles.themeOption, !unlocked && styles.themeOptionLocked]}
                  onPress={() => handleSelectTheme(themeName)}
                  disabled={!unlocked}
                >
                  <View style={[styles.themeOptionDot, { backgroundColor: THEME_COLOURS[themeName] }, !unlocked && styles.themeOptionDotLocked]} />
                  <View style={styles.themeOptionTextBlock}>
                    <Text style={[styles.themeOptionLabel, !unlocked && styles.themeOptionLabelLocked]}>
                      {themeName.charAt(0).toUpperCase() + themeName.slice(1)}
                    </Text>
                    {!unlocked && <Text style={styles.themeOptionLockText}>Unlocks at {THEME_UNLOCK_RANK[themeName]}</Text>}
                  </View>
                  {selected && <Text style={styles.themeOptionCheck}>✓</Text>}
                </Pressable>
              );
            })}
            <Pressable style={styles.sheetCancelButton} onPress={() => setShowThemePicker(false)}>
              <Text style={styles.sheetCancelText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 16,
    textAlign: 'center',
    color: COLOURS.text2,
    fontSize: FONT_SIZES.lg,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  heroCard: {
    backgroundColor: COLOURS.dark,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  heroAvatarRing: {
    borderWidth: 3,
    borderColor: COLOURS.gold,
    borderRadius: 36,
    padding: 3,
  },
  heroName: {
    marginTop: 14,
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroRole: {
    marginTop: 2,
    fontSize: FONT_SIZES.md,
    color: 'rgba(255,255,255,0.75)',
  },
  heroStaffId: {
    marginTop: 2,
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255,255,255,0.5)',
  },
  rankChip: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 12,
  },
  rankChipText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  section: {
    backgroundColor: COLOURS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLOURS.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLOURS.border,
  },
  rowLabel: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text1,
  },
  rowChevron: {
    fontSize: FONT_SIZES.lg,
    color: COLOURS.text3,
  },
  signOutLabel: {
    color: COLOURS.red,
    fontWeight: '600',
  },
  themeRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeChipDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  themeChipLabel: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
    textTransform: 'capitalize',
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(26,25,16,0.5)',
  },
  sheet: {
    backgroundColor: COLOURS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 4,
  },
  sheetTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLOURS.text1,
    marginBottom: 8,
  },
  themeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLOURS.border,
  },
  themeOptionLocked: {
    opacity: 0.5,
  },
  themeOptionDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  themeOptionDotLocked: {
    opacity: 0.6,
  },
  themeOptionTextBlock: {
    flex: 1,
  },
  themeOptionLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  themeOptionLabelLocked: {
    color: COLOURS.text3,
  },
  themeOptionLockText: {
    marginTop: 2,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text3,
  },
  themeOptionCheck: {
    fontSize: FONT_SIZES.lg,
    color: COLOURS.green,
    fontWeight: '700',
  },
  sheetCancelButton: {
    marginTop: 12,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCancelText: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
});
