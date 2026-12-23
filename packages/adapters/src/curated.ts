import {
  SCHEMA_VERSION,
  type Game,
  type GameType,
  type SeasonData,
  type SeasonTeam,
} from '@sports-parity/core';
import { parseCsv } from './csv';
import { groupWeekends, weekendLabel } from './pll/weekends';
import { easternDay, zonedToIso } from './time';

/** One game from a results file kept in the repo (`data/pll`, `data/wll`). */
export interface CuratedGame {
  season: number;
  /** US Eastern date and 24-hour time. */
  date: string;
  time: string;
  /** Franchise IDs. Sites were neutral (a touring league); "home" is the second-listed team. */
  away: string;
  awayScore: number;
  home: string;
  homeScore: number;
  /** Null where no source says. */
  overtime: boolean | null;
  type: GameType;
}

const TYPES = new Set<GameType>(['regular', 'postseason', 'tournament']);

export function parseCuratedCsv(text: string): CuratedGame[] {
  return parseCsv(text).map((r, i) => {
    const type = r.type as GameType;
    if (!TYPES.has(type)) throw new Error(`curated row ${i + 2}: unknown type ${r.type}`);
    for (const k of ['season', 'date', 'time', 'away', 'away_score', 'home', 'home_score']) {
      if (!r[k]) throw new Error(`curated row ${i + 2}: missing ${k}`);
    }
    return {
      season: Number(r.season),
      date: r.date!,
      time: r.time!,
      away: r.away!,
      awayScore: Number(r.away_score),
      home: r.home!,
      homeScore: Number(r.home_score),
      overtime: r.overtime ? r.overtime === '1' : null,
      type,
    };
  });
}

export interface CuratedLeague {
  id: string;
  /** As its Wikipedia season pages name it. */
  name: string;
  team: (franchiseId: string, season: number) => SeasonTeam | null;
  /** What one step of the timeline covers. */
  step: 'weekend' | 'day';
}

/** Build one season from the results file's rows. */
export function buildCuratedSeason(
  league: CuratedLeague,
  rows: readonly CuratedGame[],
  season: number,
  generatedAt: string,
): SeasonData {
  const games = rows
    .filter((r) => r.season === season)
    .map((r) => ({ ...r, at: zonedToIso(r.date, r.time, 'America/New_York') }))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const out: Game[] = [];
  const weekends = groupWeekends(games, (g) => g.at);
  const days = [...new Set(games.map((g) => easternDay(g.at).getTime()))].map((day) => ({
    first: new Date(day),
    last: new Date(day),
    games: games.filter((g) => easternDay(g.at).getTime() === day),
  }));
  (league.step === 'day' ? days : weekends).forEach((w, i) => {
    const period = { index: i + 1, label: weekendLabel(w.first, w.last) };
    for (const g of w.games) {
      out.push({
        id: `${league.id}_${g.date.replaceAll('-', '')}_${g.away}_${g.home}`,
        gameType: g.type,
        period,
        scheduledAt: g.at,
        status: 'final',
        home: g.home,
        away: g.away,
        neutralSite: true,
        score: { home: g.homeScore, away: g.awayScore },
        ...(g.overtime === null
          ? {}
          : { outcome: g.overtime ? ('overtime' as const) : ('regulation' as const) }),
        sourceIds: {},
      });
    }
  });
  const ids = [...new Set(games.flatMap((g) => [g.home, g.away]))].sort();
  const teams = ids.map((id) => {
    const team = league.team(id, season);
    if (!team) throw new Error(`${league.id} ${season}: unknown franchise ${id}`);
    return team;
  });
  return {
    schemaVersion: SCHEMA_VERSION,
    league: league.id,
    season: String(season),
    generatedAt,
    sources: [
      {
        name: 'wikipedia',
        url: `https://en.wikipedia.org/wiki/${season}_${league.name.replaceAll(' ', '_')}_season`,
        license: 'CC-BY-SA-4.0',
      },
    ],
    teams,
    games: out,
  };
}
