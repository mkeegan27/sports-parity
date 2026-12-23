/**
 * Build MLB seasons from Retrosheet's game logs, validate them against the core schema, and write
 * one JSON file per season plus an index for the web app. A season's log comes out after it ends.
 *
 *   pnpm data:mlb
 *   pnpm data:mlb --from 2020 --refresh
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import '@sports-parity/core/english-errors';
import { buildMlbSeason, mlbSeasonUrl } from '@sports-parity/adapters';
import { MLB, parseSeasonData } from '@sports-parity/core';
import { cachedFetch, fetchSeason, ROOT, writeIndex, writeSeason, type IndexEntry } from './files';
import { writeHistory } from './history';

const { values } = parseArgs({
  options: {
    // The first season with today's 30 teams.
    from: { type: 'string', default: '1998' },
    to: { type: 'string' },
    out: { type: 'string', default: join(ROOT, 'apps/web/public/data/mlb') },
    refresh: { type: 'boolean', default: false },
  },
});

const fetchText = cachedFetch(values.refresh);
const to = values.to ? Number(values.to) : new Date().getFullYear();
const index: IndexEntry[] = [];
for (let season = Number(values.from); season <= to; season++) {
  const log = await fetchSeason(fetchText, mlbSeasonUrl(season), season);
  if (log === null) continue;
  const data = parseSeasonData(buildMlbSeason(log, season, new Date().toISOString()));
  const entry = await writeSeason(values.out, data);
  index.push(entry);
  console.log(`mlb ${season}: ${data.teams.length} teams, ${entry.games} games`);
}
await writeIndex('mlb', values.out, index);
await writeHistory(
  MLB,
  values.out,
  index.map((s) => s.season),
);
