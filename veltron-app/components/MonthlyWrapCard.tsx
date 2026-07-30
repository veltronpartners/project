import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedReaction, withTiming, runOnJS } from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import LoadingSpinner from './LoadingSpinner';
import { COLOURS, FONT_SIZES } from '../constants/theme';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

interface WrapStats {
  tasksDone: number;
  xpEarned: number;
  streakRecord: number;
  messagesSent: number;
  docsSigned: number;
}

function AnimatedStatRow({ label, value }: { label: string; value: number }) {
  const accentColour = useThemeStore((s) => s.accentColour);
  const progress = useSharedValue(0);
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    progress.value = withTiming(value, { duration: 1200 });
  }, [value]);

  useAnimatedReaction(
    () => Math.round(progress.value),
    (current, previous) => {
      if (current !== previous) {
        runOnJS(setDisplayValue)(current);
      }
    }
  );

  return (
    <View style={styles.statRow}>
      <Text style={[styles.statValue, { color: accentColour }]}>{displayValue}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function MonthlyWrapCard() {
  const { userId } = useAuthStore();
  const accentColour = useThemeStore((s) => s.accentColour);
  const [stats, setStats] = useState<WrapStats | null>(null);
  const cardRef = useRef<View>(null);
  const now = new Date();
  const monthName = MONTH_NAMES[now.getMonth()];

  useEffect(() => {
    if (!userId) return;

    (async () => {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      const [{ count: tasksCount }, { data: xpData }, { count: messagesCount }, { count: docsCount }, { data: profileRow }] =
        await Promise.all([
          supabase
            .from('xp_events')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', userId)
            .eq('event_type', 'task_complete')
            .gte('created_at', startOfMonth),
          supabase.from('xp_events').select('points').eq('user_id', userId).gte('created_at', startOfMonth),
          supabase
            .from('chat_messages')
            .select('*', { count: 'exact', head: true })
            .eq('sender_id', userId)
            .gte('created_at', startOfMonth),
          supabase
            .from('signature_signers')
            .select('*', { count: 'exact', head: true })
            .eq('internal_user_id', userId)
            .eq('status', 'signed')
            .gte('signed_at', startOfMonth),
          supabase.from('staff_profiles').select('streak_best').eq('user_id', userId).single(),
        ]);

      const xpEarned = xpData?.reduce((sum, r) => sum + r.points, 0) ?? 0;

      setStats({
        tasksDone: tasksCount ?? 0,
        xpEarned,
        streakRecord: profileRow?.streak_best ?? 0,
        messagesSent: messagesCount ?? 0,
        docsSigned: docsCount ?? 0,
      });
    })();
  }, [userId]);

  async function handleShare() {
    if (!cardRef.current) return;
    const uri = await captureRef(cardRef, { format: 'png', quality: 1 });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
  }

  if (!stats) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <LoadingSpinner colour={COLOURS.gold} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View ref={cardRef} collapsable={false} style={styles.card}>
        <Text style={styles.monthTitle}>Your {monthName} in Veltron</Text>

        <AnimatedStatRow label="Tasks done" value={stats.tasksDone} />
        <AnimatedStatRow label="XP earned" value={stats.xpEarned} />
        <AnimatedStatRow label="Day streak record" value={stats.streakRecord} />
        <AnimatedStatRow label="Messages sent" value={stats.messagesSent} />
        <AnimatedStatRow label="Docs signed" value={stats.docsSigned} />
      </View>

      <Pressable style={[styles.shareButton, { backgroundColor: accentColour }]} onPress={handleShare}>
        <Text style={styles.shareButtonText}>Share</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.dark,
    padding: 20,
    justifyContent: 'center',
  },
  loadingContainer: {
    alignItems: 'center',
  },
  loadingText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: FONT_SIZES.lg,
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLOURS.dark,
    borderRadius: 24,
    padding: 24,
    gap: 20,
  },
  monthTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
    paddingBottom: 16,
  },
  statValue: {
    fontSize: 32,
    fontWeight: '800',
    color: COLOURS.gold,
    minWidth: 60,
  },
  statLabel: {
    fontSize: FONT_SIZES.lg,
    color: 'rgba(255,255,255,0.8)',
  },
  shareButton: {
    marginTop: 24,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLOURS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareButtonText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.dark,
  },
});
