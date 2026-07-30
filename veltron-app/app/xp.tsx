import { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { getRankProgress, rankColour } from '../lib/rank';
import { useThemeStore } from '../store/themeStore';
import CelebrationModal from '../components/CelebrationModal';
import LoadingSpinner from '../components/LoadingSpinner';
import { RANKS, RANK_XP, COLOURS, FONT_SIZES } from '../constants/theme';

interface XpData {
  xpTotal: number;
  streakCurrent: number;
  streakBest: number;
}

export default function XpScreen() {
  const router = useRouter();
  const { userId } = useAuthStore();
  const accentColour = useThemeStore((s) => s.accentColour);
  const [data, setData] = useState<XpData | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [tasksThisMonth, setTasksThisMonth] = useState(0);
  const [docsSigned, setDocsSigned] = useState(0);
  const [activeVentures, setActiveVentures] = useState(0);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (!userId) return;

    let timer: ReturnType<typeof setInterval> | undefined;

    function loadProfile() {
      supabase
        .from('staff_profiles')
        .select('xp_total, streak_current, streak_best')
        .eq('user_id', userId)
        .single()
        .then(({ data: row }) => {
          if (row) {
            setData({ xpTotal: row.xp_total, streakCurrent: row.streak_current, streakBest: row.streak_best });
            setProfileMissing(false);
            if (timer) clearInterval(timer);
          } else {
            setProfileMissing(true);
          }
        });
    }

    loadProfile();
    timer = setInterval(loadProfile, 3000);

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    supabase
      .from('xp_events')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('event_type', 'task_complete')
      .gte('created_at', startOfMonth.toISOString())
      .then(({ count }) => setTasksThisMonth(count ?? 0));

    supabase
      .from('signature_signers')
      .select('id', { count: 'exact', head: true })
      .eq('internal_user_id', userId)
      .eq('status', 'signed')
      .then(({ count }) => setDocsSigned(count ?? 0));

    supabase
      .from('ventures')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'active')
      .then(({ count }) => setActiveVentures(count ?? 0));

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [userId]);

  if (!data) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <LoadingSpinner />
        {profileMissing && <Text style={styles.loadingText}>Setting up your profile…</Text>}
      </View>
    );
  }

  const progress = getRankProgress(data.xpTotal);
  const nextRank = progress.rankIndex < RANKS.length - 1 ? RANKS[progress.rankIndex + 1] : null;

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.backAction}>‹ Back</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroCard}>
          <View style={[styles.rankChip, { backgroundColor: rankColour(progress.rank) }]}>
            <Text style={styles.rankChipText}>{progress.rank}</Text>
          </View>
          <Text style={styles.xpTotal}>{data.xpTotal} XP</Text>
          <Text style={styles.xpToNext}>
            {nextRank ? `${progress.xpToNext} XP to ${nextRank}` : 'Top rank reached'}
          </Text>
          <View style={styles.xpTrack}>
            <View style={[styles.xpFill, { width: `${progress.progress * 100}%`, backgroundColor: accentColour }]} />
          </View>
        </View>

        <View style={styles.statGrid}>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{tasksThisMonth}</Text>
            <Text style={styles.statLabel}>Tasks this month</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{data.streakCurrent}</Text>
            <Text style={styles.statLabel}>Day streak</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{docsSigned}</Text>
            <Text style={styles.statLabel}>Docs signed all-time</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{activeVentures}</Text>
            <Text style={styles.statLabel}>Active ventures</Text>
          </View>
        </View>
        {tasksThisMonth === 0 && <Text style={styles.noActivityText}>No activity this month yet.</Text>}

        <Text style={styles.sectionTitle}>Rank progression</Text>
        {RANKS.map((rank, i) => {
          const status = i < progress.rankIndex ? 'Done' : i === progress.rankIndex ? 'Current' : 'Locked';
          return (
            <View key={rank} style={styles.rankRow}>
              <View style={[styles.rankDot, { backgroundColor: rankColour(rank) }]} />
              <View style={styles.rankRowTextBlock}>
                <Text style={styles.rankRowName}>{rank}</Text>
                <Text style={styles.rankRowRange}>
                  {RANK_XP[i]}
                  {i < RANKS.length - 1 ? `–${RANK_XP[i + 1]! - 1}` : '+'} XP
                </Text>
              </View>
              <Text style={[styles.rankRowStatus, status === 'Current' && { color: accentColour, fontWeight: '700' as const }]}>{status}</Text>
            </View>
          );
        })}

        {nextRank && (
          <Pressable style={styles.milestoneBanner} onPress={() => setShowPreview(true)}>
            <Text style={[styles.milestoneTitle, { color: accentColour }]}>Next milestone</Text>
            <Text style={styles.milestoneBody}>
              Earn {progress.xpToNext} more XP to reach {nextRank}
            </Text>
          </Pressable>
        )}
      </ScrollView>

      <CelebrationModal
        visible={showPreview}
        icon="🏆"
        title={nextRank ? `You're now a ${nextRank}!` : 'Legend status'}
        subtitle="This is what it'll look like"
        onClose={() => setShowPreview(false)}
      />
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
    gap: 16,
  },
  heroCard: {
    backgroundColor: COLOURS.dark,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  rankChip: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 12,
  },
  rankChipText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  xpTotal: {
    marginTop: 14,
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  xpToNext: {
    marginTop: 4,
    fontSize: FONT_SIZES.md,
    color: 'rgba(255,255,255,0.7)',
  },
  xpTrack: {
    marginTop: 16,
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    backgroundColor: COLOURS.gold,
    borderRadius: 4,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  noActivityText: {
    marginTop: 8,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text3,
    textAlign: 'center',
  },
  statCell: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: COLOURS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLOURS.border,
    paddingVertical: 14,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLOURS.dark,
  },
  statLabel: {
    marginTop: 4,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.text1,
    marginTop: 4,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLOURS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 12,
  },
  rankDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  rankRowTextBlock: {
    flex: 1,
  },
  rankRowName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  rankRowRange: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
  },
  rankRowStatus: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text3,
  },
  rankRowStatusCurrent: {
    color: COLOURS.gold,
    fontWeight: '700',
  },
  milestoneBanner: {
    backgroundColor: COLOURS.dark,
    borderRadius: 16,
    padding: 16,
  },
  milestoneTitle: {
    color: COLOURS.gold,
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
  },
  milestoneBody: {
    marginTop: 4,
    color: '#FFFFFF',
    fontSize: FONT_SIZES.md,
  },
});
