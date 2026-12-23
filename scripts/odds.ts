/** Works out how likely each circle was to close, for the season page and the all-time stats. */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  analyzeSeason,
  closingOdds,
  newSeason,
  parseSeasonData,
  rate,
  type GameType,
  type LeagueConfig,
  type LeagueOdds,
  type Ratings,
  type SeasonData,
} from '@sports-parity/core';

/** Made by simulate-closing-odds.ts and committed. */
export const CLOSING_ODDS = join(import.meta.dirname, '../data/closing-odds.json');

/** A league's season files, oldest first. */
export async function readSeasons(dir: string, names?: readonly string[]): Promise<SeasonData[]> {
  const read = async (file: string): Promise<unknown> =>
    JSON.parse(await readFile(join(dir, `${file}.json`), 'utf8'));
  const seasons =
    names ??
    ((await read('index')) as { seasons: { season: string }[] }).seasons.map((s) => s.season);
  return Promise.all(seasons.map(async (s) => parseSeasonData(await read(s))));
}

/** The ratings each season started with, carried over from the seasons before it. */
export function startRatings(seasons: readonly SeasonData[]): Map<string, Ratings> {
  const start = new Map<string, Ratings>();
  let ratings: Ratings = {};
  for (const s of seasons) {
    ratings = newSeason(ratings);
    start.set(s.season, ratings);
    ratings = rate(ratings, s.games);
  }
  return start;
}

/** The chance of closing in each period, going into it, up to the one it closed in. */
export function oddsByPeriod(
  season: SeasonData,
  gameTypes: readonly GameType[],
  start: Ratings,
  known: Readonly<Record<string, number>> = {},
): Record<string, number> {
  const { periods, closedAt } = analyzeSeason(season, { gameTypes });
  const chances: Record<string, number> = {};
  for (const [i, { periodIndex }] of periods.entries()) {
    if (closedAt && periodIndex > closedAt.periodIndex) break;
    // Nobody has played before the first period, and no circle fits in one.
    const before = periods[i - 1]?.periodIndex;
    if (before === undefined) continue;
    chances[periodIndex] =
      known[periodIndex] ??
      closingOdds(season, { gameTypes, start, through: before, nextOnly: true }).periods[0]!.chance;
  }
  return chances;
}

/** Writes a league's `odds.json`, reusing the committed odds, and returns what it holds. */
export async function writeOdds(
  league: LeagueConfig,
  dir: string,
  seasons: readonly SeasonData[],
): Promise<LeagueOdds> {
  const known = (
    JSON.parse(await readFile(CLOSING_ODDS, 'utf8')) as Record<string, LeagueOdds['chances']>
  )[league.id];
  const start = startRatings(seasons);
  const newest = seasons.at(-1)!.season;
  const odds: LeagueOdds = {
    chances: Object.fromEntries(
      seasons.map((s) => [
        s.season,
        oddsByPeriod(s, league.defaultGameTypes, start.get(s.season)!, known?.[s.season]),
      ]),
    ),
    start: { season: newest, ratings: start.get(newest)! },
  };
  await writeFile(join(dir, 'odds.json'), JSON.stringify(odds));
  return odds;
}
