/**
 * Writes a league's `history.json`, the file behind its all-time stats page, from the season
 * files next to it. The fetch scripts call this once their seasons are written.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  analyzeSeason,
  seasonHistory,
  type CoinFlips,
  type LeagueConfig,
  type LeagueHistory,
} from '@sports-parity/core';
import { readSeasons, writeOdds } from './odds';

/** Made by simulate-coin-flips.ts and committed: past schedules don't change, and it's slow. */
export const COIN_FLIPS = join(import.meta.dirname, '../data/coin-flips.json');

export async function writeHistory(
  league: LeagueConfig,
  dir: string,
  seasons: readonly string[],
): Promise<void> {
  const coinFlips = JSON.parse(await readFile(COIN_FLIPS, 'utf8')) as Record<string, CoinFlips>;
  const files = await readSeasons(dir, seasons);
  const odds = league.closingOdds && files.length > 0 ? await writeOdds(league, dir, files) : null;
  const history: LeagueHistory = {
    seasons: [],
    teams: (files.at(-1)?.teams ?? []).map(({ franchiseId, abbr, nickname, colors }) => ({
      franchiseId,
      abbr,
      nickname,
      colors,
    })),
    coinFlips: coinFlips[league.id] ?? null,
  };
  for (const data of files) {
    const row = seasonHistory(data, league.defaultGameTypes);
    if (!row) continue;
    const periodIndex = analyzeSeason(data, { gameTypes: league.defaultGameTypes }).closedAt
      ?.periodIndex;
    const chance = periodIndex && odds?.chances[data.season]?.[periodIndex];
    if (row.closed && typeof chance === 'number') row.closed.chance = chance;
    history.seasons.push(row);
  }
  await writeFile(join(dir, 'history.json'), JSON.stringify(history));
  console.log(`wrote the history of ${history.seasons.length} ${league.id} seasons`);
}
