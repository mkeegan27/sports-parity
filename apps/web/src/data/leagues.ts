import {
  MLB,
  NBA,
  NFL,
  NHL,
  PLL,
  WLL,
  WNBA,
  type GameType, type LeagueConfig } from '@sports-parity/core';

export const LEAGUES: Record<string, LeagueConfig> = {
  nfl: NFL,
  nba: NBA,
  mlb: MLB,
  nhl: NHL,
  wnba: WNBA,
  pll: PLL,
  wll: WLL,
};

/** The game types that count: the league's own, plus any optional ones named in `?include=`. */
export function countedGameTypes(league: LeagueConfig, included: string): GameType[] {
  const allowed = new Set((league.optionalGameTypes ?? []).map((o) => o.type));
  const extra = included.split(',').filter((t): t is GameType => allowed.has(t as GameType));
  return [...league.defaultGameTypes, ...extra];
}
