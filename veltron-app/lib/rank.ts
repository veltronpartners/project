import { RANKS, RANK_XP, COLOURS } from '../constants/theme';

export interface RankProgress {
  rank: string;
  rankIndex: number;
  floor: number;
  ceiling: number | null;
  progress: number;
  xpToNext: number;
}

export function getRankProgress(xpTotal: number): RankProgress {
  let index = 0;
  for (let i = RANK_XP.length - 1; i >= 0; i--) {
    // Loop bounds guarantee every index here is valid — RANK_XP[i] is
    // always defined, TS just can't prove it under noUncheckedIndexedAccess.
    if (xpTotal >= RANK_XP[i]!) {
      index = i;
      break;
    }
  }

  const isMaxRank = index === RANKS.length - 1;
  const floor = RANK_XP[index]!;
  const ceiling = isMaxRank ? null : RANK_XP[index + 1]!;
  const progress = isMaxRank ? 1 : (xpTotal - floor) / (ceiling! - floor);

  return {
    rank: RANKS[index]!,
    rankIndex: index,
    floor,
    ceiling,
    progress: Math.max(0, Math.min(1, progress)),
    xpToNext: isMaxRank ? 0 : ceiling! - xpTotal,
  };
}

export function rankColour(rank: string): string {
  switch (rank) {
    case 'Legend':
      return COLOURS.purple;
    case 'Executive':
      return COLOURS.gold;
    case 'Lead':
      return COLOURS.blue;
    case 'Associate':
      return COLOURS.green;
    default:
      return COLOURS.text3;
  }
}
