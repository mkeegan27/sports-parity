import { NBA, NFL, PLL, WNBA, type GameType, type LeagueConfig } from '@sports-parity/core';

export const LEAGUES: Record<string, LeagueConfig> = {
  nfl: NFL,
  nba: NBA,
  wnba: WNBA,
  pll: PLL,
};

/** The game types that count: the league's own, plus any optional ones named in `?include=`. */
export function countedGameTypes(league: LeagueConfig, included: string): GameType[] {
  const allowed = new Set((league.optionalGameTypes ?? []).map((o) => o.type));
  const extra = included.split(',').filter((t): t is GameType => allowed.has(t as GameType));
  return [...league.defaultGameTypes, ...extra];
}
