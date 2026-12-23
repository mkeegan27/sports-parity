/**
 * Build NBA or WNBA seasons from SportsDataverse's season files, validate them against the core
 * schema, and write one JSON file per season plus an index for the web app. Seasons go by the year
 * they end in: 2027 is the NBA's 2026-27.
 *
 *   pnpm data:nba
 *   pnpm data:wnba --from 2020 --refresh
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import '@sports-parity/core/english-errors';
import { buildHoopsSeason, hoopsSeasonUrl } from '@sports-parity/adapters';
import { NBA, parseSeasonData, WNBA } from '@sports-parity/core';
import { cachedFetch, ROOT, writeIndex, writeSeason, type IndexEntry } from './files';
import { writeHistory } from './history';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    // The source's first season.
    from: { type: 'string', default: '2002' },
    to: { type: 'string' },
    out: { type: 'string' },
    refresh: { type: 'boolean', default: false },
  },
});
const id = positionals[0];
if (id !== 'nba' && id !== 'wnba') throw new Error('usage: fetch-hoops.ts nba|wnba [options]');
const league = id === 'nba' ? NBA : WNBA;

const out = values.out ?? join(ROOT, 'apps/web/public/data', id);
const fetchText = cachedFetch(values.refresh);
const thisYear = new Date().getFullYear();
const to = values.to ? Number(values.to) : thisYear + 1;
const index: IndexEntry[] = [];
for (let season = Number(values.from); season <= to; season++) {
  let csv: string;
  try {
    csv = await fetchText(hoopsSeasonUrl(id, season));
  } catch (error) {
    // This year's or next year's file appears once the schedule is out; any other must be there.
    if (season >= thisYear && String(error).includes(' 404 ')) continue;
    throw error;
  }
  const data = parseSeasonData(buildHoopsSeason(id, csv, season, new Date().toISOString()));
  if (data.games.length === 0) continue;
  const entry = await writeSeason(out, data);
  index.push(entry);
  console.log(
    `${id} ${entry.season}: ${data.teams.length} teams, ${entry.completed}/${entry.games} games final`,
  );
}
await writeIndex(id, out, index);
await writeHistory(
  league,
  out,
  index.map((s) => s.season),
);
