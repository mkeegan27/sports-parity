/**
 * The chance each season's circle had of closing in each period, going into it: writes
 * data/closing-odds.json. Past seasons don't change and this is slow, so the file is committed;
 * run it again once a season is over. Needs the season files (`pnpm data`).
 *
 *   pnpm data:odds
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NFL } from '@sports-parity/core';
import { CLOSING_ODDS, oddsByPeriod, readSeasons, startRatings } from './odds';

const chances: Record<string, Record<string, Record<string, number>>> = {};
for (const league of [NFL]) {
  const seasons = await readSeasons(
    join(import.meta.dirname, '../apps/web/public/data', league.id),
  );
  const start = startRatings(seasons);
  chances[league.id] = Object.fromEntries(
    seasons.map((s) => [s.season, oddsByPeriod(s, league.defaultGameTypes, start.get(s.season)!)]),
  );
}
await writeFile(CLOSING_ODDS, `${JSON.stringify(chances, null, 2)}\n`);
