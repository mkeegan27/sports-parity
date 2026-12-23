/**
 * Build NHL seasons from SportsDataverse's season files, validate them against the core schema,
 * and write one JSON file per season plus an index for the web app. Seasons go by the year they
 * end in: 2027 is 2026-27.
 *
 *   pnpm data:nhl
 *   pnpm data:nhl --from 2020 --refresh
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import '@sports-parity/core/english-errors';
import { buildNhlSeason, nhlSeasonUrl } from '@sports-parity/adapters';
import { NHL, parseSeasonData } from '@sports-parity/core';
import { cachedFetch, fetchSeason, ROOT, writeIndex, writeSeason, type IndexEntry } from './files';
import { writeHistory } from './history';

const { values } = parseArgs({
  options: {
    // The source's first season.
    from: { type: 'string', default: '2010' },
    to: { type: 'string' },
    out: { type: 'string', default: join(ROOT, 'apps/web/public/data/nhl') },
    refresh: { type: 'boolean', default: false },
  },
});

const fetchText = cachedFetch(values.refresh);
const to = values.to ? Number(values.to) : new Date().getFullYear() + 1;
const index: IndexEntry[] = [];
for (let season = Number(values.from); season <= to; season++) {
  const csv = await fetchSeason(fetchText, nhlSeasonUrl(season), season);
  if (csv === null) continue;
  const data = parseSeasonData(buildNhlSeason(csv, season, new Date().toISOString()));
  if (data.games.length === 0) continue;
  const entry = await writeSeason(values.out, data);
  index.push(entry);
  console.log(
    `nhl ${entry.season}: ${data.teams.length} teams, ${entry.completed}/${entry.games} games final`,
  );
}
await writeIndex('nhl', values.out, index);
await writeHistory(
  NHL,
  values.out,
  index.map((s) => s.season),
);
