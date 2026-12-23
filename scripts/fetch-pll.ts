/**
 * Build PLL seasons: 2019-2021 from the curated results file in the repo (data/pll), 2022 onward
 * from ESPN, classified as in adapters/pll. Each is validated against the core schema and written
 * as one JSON file per season, plus an index for the web app.
 *
 *   pnpm data:pll
 *   pnpm data:pll --from 2023 --refresh
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import '@sports-parity/core/english-errors';
import {
  buildPllEarlySeason,
  buildPllSeason,
  parsePllEarlyCsv,
  pllSeasonUrl,
} from '@sports-parity/adapters';
import { PLL, parseSeasonData } from '@sports-parity/core';
import { cachedFetch, ROOT, writeIndex, writeSeason, type IndexEntry } from './files';
import { writeHistory } from './history';

const { values } = parseArgs({
  options: {
    from: { type: 'string', default: '2019' },
    to: { type: 'string' },
    out: { type: 'string', default: join(ROOT, 'apps/web/public/data/pll') },
    refresh: { type: 'boolean', default: false },
  },
});

const fetchText = cachedFetch(values.refresh);

/** ESPN's PLL coverage starts here; earlier seasons come from the curated file. */
const ESPN_FROM = 2022;
const early = parsePllEarlyCsv(await readFile(join(ROOT, 'data/pll/2019-2021.csv'), 'utf8'));

const from = Number(values.from);
const to = values.to ? Number(values.to) : new Date().getFullYear();
const index: IndexEntry[] = [];
for (let season = from; season <= to; season++) {
  const now = new Date().toISOString();
  const data = parseSeasonData(
    season < ESPN_FROM
      ? buildPllEarlySeason(early, season, now)
      : buildPllSeason(JSON.parse(await fetchText(pllSeasonUrl(season))), season, now),
  );
  if (data.games.length === 0) continue;
  const entry = await writeSeason(values.out, data);
  index.push(entry);
  const byType = Object.entries(
    data.games.reduce<Record<string, number>>(
      (n, g) => ({ ...n, [g.gameType]: (n[g.gameType] ?? 0) + 1 }),
      {},
    ),
  )
    .map(([t, n]) => `${n} ${t}`)
    .join(', ');
  console.log(
    `pll ${season}: ${data.teams.length} teams, ${entry.completed}/${entry.games} final (${byType})`,
  );
}
await writeIndex('pll', values.out, index);
await writeHistory(
  PLL,
  values.out,
  index.map((s) => s.season),
);
