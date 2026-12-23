import {
  ESPN_SOURCE,
  espnScoreboardUrl,
  franchiseFromEspn,
  hoopsScoreboardUrl,
  MATCHUP_SOURCE,
  matchupId,
  nhlFromEspn,
  nhlScoreboardUrl,
  PLL_SCOREBOARD,
  pllDayUrl,
  pllFranchiseId,
  type Clock,
  type EspnGame,
} from '@sports-parity/adapters';

/** A league with live results: where its scoreboard is and how ESPN names its teams. */
export interface LiveLeague {
  id: string;
  /** One day's games (`YYYYMMDD`, US Eastern), or the current slate with no date. */
  scoreboard: (date?: string) => string;
  teamOf: (abbr: string) => string;
  /** How its games are timed; four quarters by default. */
  clock?: Clock;
  /** What to match games on when the season file doesn't have ESPN's IDs. */
  matchOn?: { source: string; idOf: (game: EspnGame) => string };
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
  {
    id: 'nhl',
    scoreboard: nhlScoreboardUrl,
    teamOf: nhlFromEspn,
    clock: 'hockey',
    matchOn: {
      source: MATCHUP_SOURCE,
      idOf: (g) => matchupId(g.update.scheduledAt, g.home, g.away),
    },
  },
];

/** The key in a game's `sourceIds` that a league's live updates are stored under. */
export const updateSource = (league: string): string =>
  LIVE_LEAGUES.find((l) => l.id === league)?.matchOn?.source ?? ESPN_SOURCE;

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
