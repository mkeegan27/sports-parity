import { SCHEMA_VERSION, type Game, type SeasonData, type SeasonTeam } from '@sports-parity/core';
import { parseCsv } from '../csv';
import { espnDate } from '../espn';
import { weekPeriods } from '../time';
import { nhlTeam } from './teams';

export { nhlTeam } from './teams';

/**
 * NHL seasons from SportsDataverse: open files of the league's own schedule and results, one per
 * season from 2009-10, rebuilt daily. Regular season only. The 2009-10 and 2010-11 files are each
 * missing one game.
 *
 * The files have the NHL's game IDs but not ESPN's, so live results are matched by day and teams
 * instead: two teams never meet twice in a day.
 */
const RELEASES = 'https://github.com/sportsdataverse/sportsdataverse-data/releases/download';

/** Seasons go by the year they end in: 2027 is 2026-27. */
export const nhlSeasonUrl = (season: number) =>
  `${RELEASES}/nhl_schedules/nhl_schedule_${season}.csv`;

const ESPN_SCOREBOARD = 'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard';
/** One day's games (`YYYYMMDD`, US Eastern), or the current day's with no date. */
export const nhlScoreboardUrl = (date?: string) =>
  date ? `${ESPN_SCOREBOARD}?dates=${date}` : ESPN_SCOREBOARD;

/** ESPN abbreviations that differ from the NHL's. */
const FROM_ESPN: Record<string, string> = {
  LA: 'LAK',
  NJ: 'NJD',
  SJ: 'SJS',
  TB: 'TBL',
  UTAH: 'UTA',
};
export const nhlFromEspn = (abbr: string) => nhlFranchiseId(FROM_ESPN[abbr] ?? abbr);

/** Moves keep one identity. The NHL counts Utah as a new team, not the Coyotes', so it's its own. */
const FRANCHISE_OF: Record<string, string> = { ATL: 'WPG', PHX: 'ARI' };
const nhlFranchiseId = (abbr: string) => FRANCHISE_OF[abbr] ?? abbr;

/** The key in `sourceIds` that live results are matched by. */
export const MATCHUP_SOURCE = 'matchup';
/** "20261223-BOS-TOR": the US Eastern day and both teams, in either order. */
export const matchupId = (scheduledAt: string, a: string, b: string) =>
  [espnDate(new Date(scheduledAt)), ...[a, b].sort()].join('-');

const FINAL = new Set(['OFF', 'FINAL']);

/** Build one season from its SportsDataverse schedule file. */
export function buildNhlSeason(csv: string, season: number, generatedAt: string): SeasonData {
  const rows = parseCsv(csv)
    .filter((r) => r.game_type === 'R')
    .sort(
      (a, b) =>
        Date.parse(a.game_time!) - Date.parse(b.game_time!) ||
        Number(a.game_id) - Number(b.game_id),
    );

  const teams = new Map<string, SeasonTeam>();
  const periodOf = weekPeriods(rows.map((r) => r.game_time!));
  const games = rows.map((r): Game => {
    const [home, away] = [r.home_team_abbr!, r.away_team_abbr!].map(nhlFranchiseId);
    for (const id of [home!, away!]) {
      const team = nhlTeam(id, season);
      if (!team) throw new Error(`nhl ${season}: unknown franchise ${id}`);
      teams.set(id, team);
    }
    const scheduledAt = new Date(r.game_time!).toISOString();
    const final = FINAL.has(r.game_state!);
    return {
      id: `nhl_${r.game_id}`,
      gameType: 'regular',
      period: periodOf(r.game_time!),
      scheduledAt,
      status: final ? 'final' : 'scheduled',
      home: home!,
      away: away!,
      // The file doesn't mark the handful of games played abroad or outdoors.
      neutralSite: false,
      ...(final ? { score: { home: Number(r.home_score), away: Number(r.away_score) } } : {}),
      // It marks shootouts but not overtime wins, so other games leave how they ended unsaid.
      ...(final && r.shootout === 'true' ? { outcome: 'shootout' as const } : {}),
      sourceIds: { nhl: r.game_id!, [MATCHUP_SOURCE]: matchupId(scheduledAt, home!, away!) },
    };
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    league: 'nhl',
    season: `${season - 1}-${String(season).slice(-2)}`,
    generatedAt,
    sources: [
      { name: 'sportsdataverse', url: 'https://sportsdataverse.org/', license: 'CC-BY-4.0' },
      { name: 'nhl', url: 'https://www.nhl.com/' },
    ],
    teams: [...teams.values()].sort((a, b) => (a.franchiseId < b.franchiseId ? -1 : 1)),
    games,
  };
}
