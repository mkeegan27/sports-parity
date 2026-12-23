import { SCHEMA_VERSION, type Game, type SeasonData, type SeasonTeam } from '@sports-parity/core';
import { parseCsv } from '../csv';
import { easternDay } from '../time';
import { lookIn, NBA_FRANCHISES, WNBA_FRANCHISES } from './teams';

/**
 * NBA and WNBA seasons from SportsDataverse: open files of ESPN's schedules and results, one per
 * season, rebuilt daily. Games keep their ESPN IDs, so live results match them directly.
 *
 * Only games that count in the standings are kept: no All-Star games, no in-season cup finals,
 * no playoffs (the circle has always closed long before them). Known gaps in the source: the
 * WNBA's 2003 and 2004 seasons are missing two and three games.
 */
const RELEASES = 'https://github.com/sportsdataverse/sportsdataverse-data/releases/download';
const FRANCHISES = { nba: NBA_FRANCHISES, wnba: WNBA_FRANCHISES };
export type HoopsLeague = keyof typeof FRANCHISES;

/** Seasons go by the year they end in: 2027 is the NBA's 2026-27. */
export const hoopsSeasonUrl = (league: HoopsLeague, season: number) =>
  `${RELEASES}/espn_${league}_schedules/${league}_schedule_${season}.csv`;

/** "2026-27" for the NBA, whose seasons span New Year; "2026" for the WNBA. */
export const hoopsSeasonKey = (league: HoopsLeague, season: number) =>
  league === 'nba' ? `${season - 1}-${String(season).slice(-2)}` : String(season);

const ESPN_SCOREBOARDS = 'https://site.api.espn.com/apis/site/v2/sports/basketball';
/** One day's games (`YYYYMMDD`, US Eastern), or the current day's with no date. */
export const hoopsScoreboardUrl = (league: HoopsLeague, date?: string) =>
  `${ESPN_SCOREBOARDS}/${league}/scoreboard${date ? `?dates=${date}` : ''}`;

const REGULAR_SEASON = '2';
/** ESPN's competition types for games outside the standings: All-Star games and cup finals. */
const EXHIBITIONS = new Set(['4', '39']);
const DAY_MS = 86_400_000;

/** The Monday (as UTC midnight) of the US Eastern week a game is in. */
function monday(iso: string): number {
  const day = easternDay(iso);
  return day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY_MS;
}

/** Build one season from its SportsDataverse schedule file. */
export function buildHoopsSeason(
  league: HoopsLeague,
  csv: string,
  season: number,
  generatedAt: string,
): SeasonData {
  const franchises = FRANCHISES[league];
  // Exhibitions the types miss are against sides that aren't franchises, so those go too. A
  // postponed game is listed again, with a new ID, once it has a new date.
  const listed = parseCsv(csv)
    .filter(
      (r) =>
        r.season_type === REGULAR_SEASON &&
        !EXHIBITIONS.has(r.type_id!) &&
        r.status_type_name !== 'STATUS_POSTPONED' &&
        franchises[r.home_id!] &&
        franchises[r.away_id!],
    )
    .sort((a, b) => Date.parse(a.date!) - Date.parse(b.date!) || Number(a.id) - Number(b.id));

  // The source lists one 2011 WNBA game twice. No two teams meet twice in a day in basketball.
  const seen = new Set<string>();
  const rows = listed.filter((r) => {
    const key = `${easternDay(r.date!).getTime()} ${r.home_id} ${r.away_id}`;
    return !seen.has(key) && seen.add(key);
  });

  const teams = new Map<string, SeasonTeam>();
  for (const r of rows) {
    for (const side of ['home', 'away']) {
      const f = franchises[r[`${side}_id`]!]!;
      const { abbr, primary, secondary } = lookIn(f, season);
      teams.set(f.id, {
        franchiseId: f.id,
        abbr,
        name: r[`${side}_display_name`]!.replace(/\s+/g, ' '),
        nickname: r[`${side}_name`]!,
        colors: { primary, secondary },
        groups: [],
      });
    }
  }

  // Weeks run Monday to Sunday and are numbered through the season; weeks off don't count.
  const weeks = [...new Set(rows.map((r) => monday(r.date!)))].sort((a, b) => a - b);
  const games = rows.map((r): Game => {
    const week = weeks.indexOf(monday(r.date!)) + 1;
    const status = statusOf(r.status_type_name!);
    return {
      id: `${league}_${r.id}`,
      gameType: 'regular',
      period: { index: week, label: `Week ${week}` },
      scheduledAt: new Date(r.date!).toISOString(),
      status,
      home: franchises[r.home_id!]!.id,
      away: franchises[r.away_id!]!.id,
      neutralSite: r.neutral_site === 'true',
      ...(status === 'final'
        ? {
            score: { home: Number(r.home_score), away: Number(r.away_score) },
            outcome: Number(r.status_period) > 4 ? ('overtime' as const) : ('regulation' as const),
          }
        : {}),
      sourceIds: { espn: r.id! },
    };
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    league,
    season: hoopsSeasonKey(league, season),
    generatedAt,
    sources: [
      { name: 'sportsdataverse', url: 'https://sportsdataverse.org/', license: 'CC-BY-4.0' },
      { name: 'espn', url: `https://www.espn.com/${league}/` },
    ],
    teams: [...teams.values()].sort((a, b) => (a.franchiseId < b.franchiseId ? -1 : 1)),
    games,
  };
}

/** Anything not final or called off is still to be played: live results fill in the rest. */
function statusOf(name: string): 'final' | 'cancelled' | 'scheduled' {
  if (name === 'STATUS_FINAL') return 'final';
  // The one forfeit (Aces at Mystics, August 2018) has no score, so it can't count as a win here.
  if (name === 'STATUS_CANCELED' || name === 'STATUS_FORFEIT') return 'cancelled';
  return 'scheduled';
}
