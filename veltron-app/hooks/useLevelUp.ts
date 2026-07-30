import { useCallback, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';
import { AwardXpResult } from '../lib/xp';

const RANK_PERKS: Record<string, string> = {
  Associate: "You're building real momentum — keep it up.",
  Lead: 'Unlocked: priority visibility on the Team directory.',
  Executive: 'Unlocked: gold rank styling across the app.',
  Legend: 'Top rank reached — legend status company-wide.',
};

interface Celebration {
  icon: string;
  title: string;
  subtitle: string;
}

export function useLevelUp() {
  const [showConfetti, setShowConfetti] = useState(false);
  const [celebration, setCelebration] = useState<Celebration | null>(null);

  const dismissConfetti = useCallback(() => setShowConfetti(false), []);
  const dismissCelebration = useCallback(() => setCelebration(null), []);

  const triggerLevelUp = useCallback(async (result: AwardXpResult, userName: string) => {
    if (!result.rankUp || !result.newRank) return;

    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await new Promise((r) => setTimeout(r, 200));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await new Promise((r) => setTimeout(r, 200));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    setShowConfetti(true);
    setTimeout(() => {
      setCelebration({
        icon: '🏆',
        title: `You're now a ${result.newRank}!`,
        subtitle: RANK_PERKS[result.newRank!] ?? 'Keep up the great work.',
      });
    }, 400);

    const { data: recipients } = await supabase.from('staff_profiles').select('user_id').not('push_token', 'is', null);
    const userIds = (recipients ?? []).map((r) => r.user_id);
    if (userIds.length > 0) {
      await supabase.functions.invoke('notify', {
        body: {
          userIds,
          title: `${userName} just reached ${result.newRank} rank! 🎉`,
          body: 'Tap to see the Team directory.',
        },
      });
    }
  }, []);

  return { showConfetti, celebration, dismissConfetti, dismissCelebration, triggerLevelUp };
}
