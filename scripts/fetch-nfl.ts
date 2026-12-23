/**
 * Fetch NFL seasons from nflverse, validate them against the core schema, and write one
 * JSON file per season plus an index for the web app.
 *
 *   pnpm data:nfl                     # 2002 through the latest season, cached downloads
 *   pnpm data:nfl --from 1999 --refresh
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import '@sports-parity/core/english-errors';
import { NflverseAdapter } from '@sports-parity/adapters';
import { NFL, parseSeasonData, SCHEMA_VERSION, type SeasonData } from '@sports-parity/core';
import { cachedFetch, ROOT, writeIndex, writeSeason, type IndexEntry } from './files';
import { writeHistory } from './history';

const { values } = parseArgs({
  options: {
    from: { type: 'string', default: '2002' },
    to: { type: 'string' },
    out: { type: 'string', default: join(ROOT, 'apps/web/public/data/nfl') },
    refresh: { type: 'boolean', default: false },
  },
});

const adapter = new NflverseAdapter(cachedFetch(values.refresh));
const from = Number(values.from);
// Seasons with no games yet (e.g. next year's before the schedule is out) are skipped below.
const to = values.to ? Number(values.to) : new Date().getFullYear();

const index: IndexEntry[] = [];
for (let season = from; season <= to; season++) {
  const [teams, games] = await Promise.all([
    adapter.fetchTeams(season),
    adapter.fetchSchedule(season),
  ]);
  if (games.length === 0) continue;
  const data: SeasonData = parseSeasonData({
    schemaVersion: SCHEMA_VERSION,
    league: 'nfl',
    season: String(season),
    generatedAt: new Date().toISOString(),
    sources: [adapter.source],
    teams,
    games,
  });
  const entry = await writeSeason(values.out, data);
  index.push(entry);
  console.log(
    `nfl ${season}: ${teams.length} teams, ${entry.completed}/${entry.games} games final`,
  );
}
await writeIndex('nfl', values.out, index);
await writeHistory(
  NFL,
  values.out,
  index.map((s) => s.season),
);
