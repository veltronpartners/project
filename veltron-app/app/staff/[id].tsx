import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, Linking, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { fetchStaffMember, StaffMember } from '../../lib/staff';
import { roleLabel } from '../../lib/roles';
import { getRankProgress, rankColour } from '../../lib/rank';
import { usePresenceStore } from '../../store/presenceStore';
import { useThemeStore } from '../../store/themeStore';
import StaffAvatar from '../../components/StaffAvatar';
import LoadingSpinner from '../../components/LoadingSpinner';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

export default function StaffProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const accentColour = useThemeStore((s) => s.accentColour);
  const [member, setMember] = useState<StaffMember | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const isOnline = usePresenceStore((s) => s.onlineUserIds.has(id));

  useEffect(() => {
    if (!id) return;

    let timer: ReturnType<typeof setInterval> | undefined;

    function load() {
      fetchStaffMember(id).then((result) => {
        if (result) {
          setMember(result);
          setNotFound(false);
          if (timer) clearInterval(timer);
        } else {
          setNotFound(true);
        }
      });
    }

    load();
    timer = setInterval(load, 3000);
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [id]);

  if (!member) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <LoadingSpinner />
        {notFound && <Text style={styles.loadingText}>Waiting for their profile to sync…</Text>}
      </View>
    );
  }

  const rankProgress = getRankProgress(member.xpTotal);

  async function copyEmail() {
    if (!member) return;
    await Clipboard.setStringAsync(member.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.topBarAction}>‹ Team</Text>
        </Pressable>
        <Pressable
          onPress={() => Alert.alert(member.fullName)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="More options"
        >
          <Text style={styles.topBarAction}>⋯</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroCard}>
          <View style={[styles.heroAvatarRing, { borderColor: accentColour }]}>
            <StaffAvatar userId={member.id} size={80} avatarUrl={member.avatarUrl} avatarBg={member.avatarBg} avatarFg={member.avatarFg} name={member.shortName ?? member.fullName} />
          </View>
          <Text style={styles.heroName}>{member.fullName}</Text>
          <Text style={styles.heroRole}>{roleLabel(member.role)}</Text>
          {member.staffId && <Text style={styles.heroStaffId}>{member.staffId}</Text>}
          <View style={[styles.rankChip, { backgroundColor: rankColour(member.rank) }]}>
            <Text style={styles.rankChipText}>{member.rank}</Text>
          </View>
        </View>

        <View style={styles.actionGrid}>
          <Pressable style={styles.actionCell} onPress={() => router.push(`/chat/${member.id}`)}>
            <Text style={styles.actionIcon}>💬</Text>
            <Text style={styles.actionLabel}>Message</Text>
          </Pressable>
          <Pressable style={styles.actionCell} onPress={() => Linking.openURL(`mailto:${member.email}`)}>
            <Text style={styles.actionIcon}>✉️</Text>
            <Text style={styles.actionLabel}>Email</Text>
          </Pressable>
          <Pressable
            style={styles.actionCell}
            onPress={() => member.phone && Linking.openURL(`tel:${member.phone}`)}
          >
            <Text style={styles.actionIcon}>📞</Text>
            <Text style={styles.actionLabel}>Call</Text>
          </Pressable>
          <Pressable style={styles.actionCell} onPress={() => Linking.openURL('https://staff.veltronpartners.com/calendar')}>
            <Text style={styles.actionIcon}>📅</Text>
            <Text style={styles.actionLabel}>Schedule</Text>
          </Pressable>
        </View>

        <View style={styles.infoCard}>
          <Pressable style={styles.infoRow} onPress={copyEmail}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={[styles.infoValueGold, { color: accentColour }]}>{copied ? 'Copied!' : member.email}</Text>
          </Pressable>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Phone</Text>
            <Text style={styles.infoValue}>{member.phone ?? '—'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Staff ID</Text>
            <Text style={styles.infoValue}>{member.staffId ?? '—'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Status</Text>
            <Text style={styles.infoValue}>{isOnline ? 'Online' : 'Offline'}</Text>
          </View>
        </View>

        <View style={styles.xpCard}>
          <View style={[styles.rankChip, { backgroundColor: rankColour(member.rank) }]}>
            <Text style={styles.rankChipText}>{member.rank}</Text>
          </View>
          <View style={styles.xpTrack}>
            <View style={[styles.xpFill, { width: `${rankProgress.progress * 100}%`, backgroundColor: accentColour }]} />
          </View>
          <Text style={styles.xpTotalText}>{member.xpTotal} XP</Text>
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
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  topBarAction: {
    fontSize: FONT_SIZES.lg,
    color: COLOURS.text1,
    fontWeight: '600',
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
    borderRadius: 46,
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
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCell: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: COLOURS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLOURS.border,
    paddingVertical: 16,
    alignItems: 'center',
  },
  actionIcon: {
    fontSize: 22,
  },
  actionLabel: {
    marginTop: 6,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text1,
    fontWeight: '600',
  },
  infoCard: {
    backgroundColor: COLOURS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 4,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoLabel: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  infoValue: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text1,
    fontWeight: '600',
  },
  infoValueGold: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.gold,
    fontWeight: '600',
  },
  xpCard: {
    backgroundColor: COLOURS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 16,
  },
  xpTrack: {
    marginTop: 12,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLOURS.bg2,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    backgroundColor: COLOURS.gold,
    borderRadius: 4,
  },
  xpTotalText: {
    marginTop: 8,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
});
