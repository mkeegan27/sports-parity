import { SCHEMA_VERSION, type Game, type SeasonData, type SeasonTeam } from '@sports-parity/core';
import { parseCsv } from '../csv';
import { weekPeriods, zonedToIso } from '../time';
import { mlbFromRetrosheet, mlbTeam } from './teams';

export { mlbTeam } from './teams';

/**
 * MLB seasons from Retrosheet's game logs, one file per finished season, from the Chadwick
 * Bureau's copy on GitHub. Regular season only (tiebreaker games count, as they do in the
 * standings). Seasons appear once they're over, so there's nothing live here.
 *
 * Retrosheet asks that this notice go with its data: "The information used here was obtained free
 * of charge from and is copyrighted by Retrosheet. Interested parties may contact Retrosheet at
 * www.retrosheet.org."
 */
const RETROSHEET = 'https://raw.githubusercontent.com/chadwickbureau/retrosheet/master/seasons';
export const mlbSeasonUrl = (season: number) =>
  `${RETROSHEET}/${season}/${season === 2024 ? 'gl2024.txt' : `GL${season}.TXT`}`;

/** The game log's fields this reads, by position. The files have no header row. */
const FIELD = {
  date: 0,
  number: 1,
  away: 3,
  home: 6,
  awayScore: 9,
  homeScore: 10,
  light: 12,
  completion: 13,
};
const HEADER = Array.from({ length: FIELD.completion + 1 }, (_, i) => i).join(',');

/**
 * Logs say only whether a game was played by day or night, so start times are stand-ins that put
 * a day's games in a sensible order: afternoon games, then the second game of a doubleheader, then
 * the night's.
 */
const startTime = (night: boolean, number: string) =>
  night ? (number === '1' ? '17:00' : '19:00') : number === '2' ? '16:00' : '13:00';

const isoDay = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

/** Build one season from its game log. */
export function buildMlbSeason(log: string, season: number, generatedAt: string): SeasonData {
  const rows = parseCsv(`${HEADER}\n${log}`).map((r) => {
    const get = (field: keyof typeof FIELD) => r[FIELD[field]]!;
    // A suspended game had no winner until it was finished, sometimes weeks later.
    const finished = get('completion').split(',')[0];
    const date = finished || get('date');
    const time = startTime(!finished && get('light') === 'N', get('number'));
    return {
      id: `mlb_${get('date')}_${get('away')}_${get('home')}_${get('number')}`,
      scheduledAt: zonedToIso(isoDay(date), time, 'America/New_York'),
      home: mlbFromRetrosheet(get('home')),
      away: mlbFromRetrosheet(get('away')),
      score: { home: Number(get('homeScore')), away: Number(get('awayScore')) },
    };
  });
  rows.sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));

  const teams = new Map<string, SeasonTeam>();
  const periodOf = weekPeriods(rows.map((r) => r.scheduledAt));
  const games = rows.map(({ id, scheduledAt, home, away, score }): Game => {
    for (const t of [home, away]) {
      const team = mlbTeam(t, season);
      if (!team) throw new Error(`mlb ${season}: unknown franchise ${t}`);
      teams.set(t, team);
    }
    return {
      id,
      gameType: 'regular',
      period: periodOf(scheduledAt),
      scheduledAt,
      status: 'final',
      home,
      away,
      neutralSite: false,
      score,
      sourceIds: { retrosheet: id.slice('mlb_'.length) },
    };
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    league: 'mlb',
    season: String(season),
    generatedAt,
    sources: [{ name: 'retrosheet', url: 'https://www.retrosheet.org/' }],
    teams: [...teams.values()].sort((a, b) => (a.franchiseId < b.franchiseId ? -1 : 1)),
    games,
  };
}
