import {
  espnScoreboardUrl,
  franchiseFromEspn,
  hoopsScoreboardUrl,
  PLL_SCOREBOARD,
  pllDayUrl,
  pllFranchiseId,
} from '@sports-parity/adapters';

/** A league with live results: where its scoreboard is and how ESPN names its teams. */
export interface LiveLeague {
  id: string;
  /** One day's games (`YYYYMMDD`, US Eastern), or the current slate with no date. */
  scoreboard: (date?: string) => string;
  teamOf: (abbr: string) => string;
}

export const LIVE_LEAGUES: readonly LiveLeague[] = [
  { id: 'nfl', scoreboard: espnScoreboardUrl, teamOf: franchiseFromEspn },
  {
    id: 'pll',
    scoreboard: (date) => (date ? pllDayUrl(date) : PLL_SCOREBOARD),
    teamOf: pllFranchiseId,
  },
  // Both leagues' franchise IDs are ESPN's own abbreviations.
  { id: 'nba', scoreboard: (date) => hoopsScoreboardUrl('nba', date), teamOf: (abbr) => abbr },
  { id: 'wnba', scoreboard: (date) => hoopsScoreboardUrl('wnba', date), teamOf: (abbr) => abbr },
];

/** Each league is checked this often. */
const EVERY_MINUTES = 5;

/**
 * The leagues to check in this minute's run. They take turns, because a run on Cloudflare's free
 * plan gets 10 ms of CPU and an NBA season alone takes a few of them.
 */
export function leaguesDue(now: Date): LiveLeague[] {
  const turn = Math.floor(now.getTime() / 60_000) % EVERY_MINUTES;
  return LIVE_LEAGUES.filter((_, i) => i % EVERY_MINUTES === turn);
}
