/**
 * Writes a league's `history.json`, the file behind its all-time stats page, from the season
 * files next to it. The fetch scripts call this once their seasons are written.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  parseSeasonData,
  seasonHistory,
  type CoinFlips,
  type LeagueConfig,
  type LeagueHistory,
} from '@sports-parity/core';

/** Made by simulate-coin-flips.ts and committed: past schedules don't change, and it's slow. */
export const COIN_FLIPS = join(import.meta.dirname, '../data/coin-flips.json');

export async function writeHistory(
  league: LeagueConfig,
  dir: string,
  seasons: readonly string[],
): Promise<void> {
  const coinFlips = JSON.parse(await readFile(COIN_FLIPS, 'utf8')) as Record<string, CoinFlips>;
  const history: LeagueHistory = { seasons: [], coinFlips: coinFlips[league.id] ?? null };
  for (const season of seasons) {
    const data = parseSeasonData(JSON.parse(await readFile(join(dir, `${season}.json`), 'utf8')));
    const row = seasonHistory(data, league.defaultGameTypes);
    if (row) history.seasons.push(row);
  }
  await writeFile(join(dir, 'history.json'), JSON.stringify(history));
  console.log(`wrote the history of ${history.seasons.length} ${league.id} seasons`);
}
