import { View, Text, Pressable, Switch, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { useSettingsStore } from '../store/settingsStore';
import { useThemeStore } from '../store/themeStore';
import { FONT_SIZES, COLOURS } from '../constants/theme';

const FONT_SIZE_OPTIONS: { pref: 'sm' | 'md' | 'lg' | 'xl'; label: string }[] = [
  { pref: 'sm', label: 'Small' },
  { pref: 'md', label: 'Medium' },
  { pref: 'lg', label: 'Large' },
  { pref: 'xl', label: 'Extra Large' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { userId } = useAuthStore();
  const {
    fontSizePref,
    setFontSize,
    darkMode,
    setDarkMode,
    notifyPush,
    setNotifyPush,
    notifyChat,
    setNotifyChat,
    notifyEmail,
    setNotifyEmail,
    showReadReceipts,
    setShowReadReceipts,
    showOnlineStatus,
    setShowOnlineStatus,
  } = useSettingsStore();
  const accentColour = useThemeStore((s) => s.accentColour);

  async function updateField(field: string, value: boolean | string) {
    if (!userId) return;
    await supabase
      .from('staff_profiles')
      .update({ [field]: value })
      .eq('user_id', userId);
  }

  function selectFontSize(pref: 'sm' | 'md' | 'lg' | 'xl') {
    setFontSize(pref);
    updateField('font_size_pref', pref);
  }

  function toggle(setter: (v: boolean) => void, field: string, value: boolean) {
    setter(value);
    updateField(field, value);
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.backAction}>‹ Profile</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.sectionTitle}>Display</Text>
        <View style={styles.section}>
          <Text style={styles.subLabel}>Text size</Text>
          <View style={styles.segmentedControl}>
            {FONT_SIZE_OPTIONS.map((option) => (
              <Pressable
                key={option.pref}
                style={[styles.segment, fontSizePref === option.pref && styles.segmentActive]}
                onPress={() => selectFontSize(option.pref)}
              >
                <Text style={[styles.segmentText, fontSizePref === option.pref && styles.segmentTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.previewBox}>
            <Text style={{ fontSize: FONT_SIZES[fontSizePref], color: COLOURS.text1 }}>
              The quick brown fox jumps over the lazy dog
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Dark mode</Text>
            <Switch value={darkMode} onValueChange={(v) => toggle(setDarkMode, 'dark_mode', v)} trackColor={{ true: accentColour }} />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Notifications</Text>
        <View style={styles.section}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Push alerts</Text>
            <Switch value={notifyPush} onValueChange={(v) => toggle(setNotifyPush, 'notify_push', v)} trackColor={{ true: accentColour }} />
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Chat notifications</Text>
            <Switch value={notifyChat} onValueChange={(v) => toggle(setNotifyChat, 'notify_chat', v)} trackColor={{ true: accentColour }} />
          </View>
          <View style={[styles.row, styles.rowLast]}>
            <Text style={styles.rowLabel}>Email notifications</Text>
            <Switch value={notifyEmail} onValueChange={(v) => toggle(setNotifyEmail, 'notify_email', v)} trackColor={{ true: accentColour }} />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Privacy</Text>
        <View style={styles.section}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Show read receipts</Text>
            <Switch
              value={showReadReceipts}
              onValueChange={(v) => toggle(setShowReadReceipts, 'show_read_receipts', v)}
              trackColor={{ true: accentColour }}
            />
          </View>
          <View style={[styles.row, styles.rowLast]}>
            <Text style={styles.rowLabel}>Show online status</Text>
            <Switch
              value={showOnlineStatus}
              onValueChange={(v) => toggle(setShowOnlineStatus, 'show_online_status', v)}
              trackColor={{ true: accentColour }}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  backAction: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 8,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLOURS.text2,
    marginTop: 12,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  section: {
    backgroundColor: COLOURS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 14,
  },
  subLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
    marginBottom: 8,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: COLOURS.bg2,
    borderRadius: 10,
    padding: 4,
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentActive: {
    backgroundColor: COLOURS.dark,
  },
  segmentText: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  previewBox: {
    marginTop: 12,
    backgroundColor: COLOURS.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLOURS.border,
    marginTop: 4,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowLabel: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text1,
  },
});
