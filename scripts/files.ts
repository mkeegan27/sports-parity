/** What the fetch scripts share: cached downloads, and a league's season and index files. */
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defaultFetchText, type FetchText } from '@sports-parity/adapters';
import { SCHEMA_VERSION, type SeasonData } from '@sports-parity/core';

export const ROOT = join(import.meta.dirname, '..');
const CACHE_DIR = join(ROOT, 'data/cache');
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

/** Download with an on-disk cache so repeated runs don't hammer the source. */
export const cachedFetch =
  (refresh: boolean): FetchText =>
  async (url) => {
    const file = join(CACHE_DIR, createHash('sha1').update(url).digest('hex').slice(0, 16));
    if (!refresh) {
      const info = await stat(file).catch(() => null);
      if (info && Date.now() - info.mtimeMs < CACHE_TTL_MS) return readFile(file, 'utf8');
    }
    const text = await defaultFetchText(url);
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(file, text);
    return text;
  };

export interface IndexEntry {
  season: string;
  games: number;
  completed: number;
}

/** Write one season's file and return its line in the league's index. */
export async function writeSeason(dir: string, data: SeasonData): Promise<IndexEntry> {
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, `${data.season}.json`), JSON.stringify(data));
  const completed = data.games.filter((g) => g.status === 'final').length;
  return { season: data.season, games: data.games.length, completed };
}

export async function writeIndex(
  league: string,
  dir: string,
  seasons: readonly IndexEntry[],
): Promise<void> {
  const generatedAt = new Date().toISOString();
  await writeFile(
    join(dir, 'index.json'),
    JSON.stringify({ schemaVersion: SCHEMA_VERSION, league, generatedAt, seasons }),
  );
  console.log(`wrote ${seasons.length} seasons to ${dir}`);
}
