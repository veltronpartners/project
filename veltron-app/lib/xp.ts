import { supabase } from './supabase';

const RANK_THRESHOLDS = [
  { rank: 'Recruit', min: 0 },
  { rank: 'Associate', min: 100 },
  { rank: 'Lead', min: 400 },
  { rank: 'Executive', min: 800 },
  { rank: 'Legend', min: 1500 },
];

export const XP_AWARDS = {
  clock_in: 10,
  task_complete: 25,
  doc_signed: 40,
  revenue_report_submitted: 50,
  streak_5_day: 30,
  streak_30_day: 100,
  royalty_milestone: 75,
  message_sent: 2,
  task_assigned: 5,
};

const MESSAGE_XP_DAILY_CAP = 20;

export function getRankFromXP(xp: number): string {
  let rank = RANK_THRESHOLDS[0]!.rank;
  for (const tier of RANK_THRESHOLDS) {
    if (xp >= tier.min) rank = tier.rank;
  }
  return rank;
}

export interface AwardXpResult {
  rankUp: boolean;
  newRank?: string;
  previousRank?: string;
  xpTotal: number;
}

export async function awardXP(
  userId: string,
  points: number,
  eventType: keyof typeof XP_AWARDS
): Promise<AwardXpResult> {
  const { data: profileBefore } = await supabase
    .from('staff_profiles')
    .select('xp_total, rank')
    .eq('user_id', userId)
    .single();

  const previousXpTotal = profileBefore?.xp_total ?? 0;
  const previousRank = profileBefore?.rank ?? 'Recruit';

  if (eventType === 'message_sent') {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const { count } = await supabase
      .from('xp_events')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('event_type', 'message_sent')
      .gte('created_at', startOfDay.toISOString());

    const pointsSoFar = (count ?? 0) * XP_AWARDS.message_sent;
    if (pointsSoFar >= MESSAGE_XP_DAILY_CAP) {
      return { rankUp: false, xpTotal: previousXpTotal };
    }
  }

  await supabase.from('xp_events').insert({ user_id: userId, event_type: eventType, points });

  const newXpTotal = previousXpTotal + points;
  const newRank = getRankFromXP(newXpTotal);

  await supabase.from('staff_profiles').update({ xp_total: newXpTotal, rank: newRank }).eq('user_id', userId);

  const rankUp = newRank !== previousRank;
  return rankUp
    ? { rankUp, newRank, previousRank, xpTotal: newXpTotal }
    : { rankUp, xpTotal: newXpTotal };
}
