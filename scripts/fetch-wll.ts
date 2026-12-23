/**
 * Build Women's Lacrosse League seasons from the curated results file in the repo (data/wll),
 * validate them against the core schema, and write one JSON file per season plus an index for the
 * web app.
 *
 *   pnpm data:wll
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import '@sports-parity/core/english-errors';
import { buildWllSeason, parseCuratedCsv } from '@sports-parity/adapters';
import { parseSeasonData, WLL } from '@sports-parity/core';
import { ROOT, writeIndex, writeSeason, type IndexEntry } from './files';
import { writeHistory } from './history';

const { values } = parseArgs({
  options: { out: { type: 'string', default: join(ROOT, 'apps/web/public/data/wll') } },
});

const rows = parseCuratedCsv(await readFile(join(ROOT, 'data/wll/results.csv'), 'utf8'));
const index: IndexEntry[] = [];
for (const season of [...new Set(rows.map((r) => r.season))].sort((a, b) => a - b)) {
  const data = parseSeasonData(buildWllSeason(rows, season, new Date().toISOString()));
  const entry = await writeSeason(values.out, data);
  index.push(entry);
  console.log(`wll ${season}: ${data.teams.length} teams, ${entry.games} games`);
}
await writeIndex('wll', values.out, index);
await writeHistory(
  WLL,
  values.out,
  index.map((s) => s.season),
);
