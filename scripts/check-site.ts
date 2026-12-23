/**
 * Checks the live site from outside: the page loads, its data is readable, and live scores are
 * keeping up. Exits with an error if not. The "Site check" workflow runs it every hour, and
 * GitHub emails when it fails.
 *
 *   pnpm check:site
 */
import '@sports-parity/core/english-errors';
import {
  MLB,
  NBA,
  NFL,
  NHL,
  parseSeasonData,
  PLL,
  WLL,
  WNBA,
  type LeagueConfig,
  type SeasonData,
} from '@sports-parity/core';

const SITE = 'https://parity.mikekeegan.com';
const LEAGUES = [NFL, NBA, MLB, NHL, WNBA, PLL, WLL];

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** The Worker checks every 5 minutes during a game, so this many missed in a row is a problem. */
const LIVE_MAX_AGE = 30 * MINUTE;
/** The Worker follows a game this long after kickoff (GAME_WINDOW in apps/ingest). */
const GAME_WINDOW = 6 * HOUR;
/** Otherwise it checks every 3 hours in season (SWEEP_EVERY), plus an hour's slack. */
const SWEEP_MAX_AGE = 4 * HOUR;
/** In season means a game within 10 days (IN_SEASON), less an hour for the first check to run. */
const IN_SEASON = 10 * 24 * HOUR - HOUR;
/** Every game should have a result by now. */
const FINAL_BY = 12 * HOUR;

const minutes = (ms: number) => `${Math.round(ms / MINUTE)} minutes`;

/** What's wrong with a league's live scores, in words. Empty when they're keeping up. */
export function staleScores(
  games: SeasonData['games'],
  checkedAt: string | null,
  now: number,
): string[] {
  const problems: string[] = [];
  const open = games.filter((g) => g.status === 'scheduled' || g.status === 'in_progress');
  const since = (g: { scheduledAt: string }) => now - Date.parse(g.scheduledAt);

  const live = open.some((g) => since(g) > LIVE_MAX_AGE && since(g) < GAME_WINDOW);
  const inSeason = games.some((g) => Math.abs(since(g)) < IN_SEASON);
  const maxAge = live ? LIVE_MAX_AGE : inSeason ? SWEEP_MAX_AGE : Infinity;
  const age = checkedAt ? now - Date.parse(checkedAt) : Infinity;
  if (maxAge !== Infinity && age > maxAge) {
    problems.push(
      checkedAt
        ? `scores last checked ${minutes(age)} ago, expected within ${minutes(maxAge)}`
        : 'scores have never been checked',
    );
  }

  const overdue = open.filter((g) => since(g) > FINAL_BY);
  if (overdue.length > 0) {
    problems.push(`no final result for ${overdue.map((g) => g.id).join(', ')}`);
  }
  return problems;
}

/** One retry, so a single dropped request doesn't send an email. */
async function get(path: string): Promise<Response> {
  const attempt = async () => {
    const res = await fetch(SITE + path, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`${path} answered ${res.status}`);
    return res;
  };
  return attempt().catch(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    return attempt();
  });
}

async function checkPage(): Promise<string[]> {
  const html = await (await get('/nfl')).text();
  const script = /src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1];
  if (!script) return ['no script in the HTML'];
  const type = (await get(script)).headers.get('content-type') ?? '';
  return type.includes('javascript') ? [] : [`${script} is served as "${type}"`];
}

async function checkLeague({ id: league, resultsOnly }: LeagueConfig): Promise<string[]> {
  if (resultsOnly) {
    const index = (await (await get(`/data/${league}/index.json`)).json()) as {
      seasons: { season: string }[];
    };
    const newest = index.seasons.at(-1)?.season;
    if (!newest) return ['no seasons'];
    parseSeasonData(await (await get(`/data/${league}/${newest}.json`)).json());
    return [];
  }
  const latest = (await (await get(`/data/${league}/latest.json`)).json()) as {
    season: string;
    checkedAt: string | null;
  };
  const file = await get(`/data/${league}/${latest.season}.json`);
  const season = parseSeasonData(await file.json());
  return staleScores(season.games, latest.checkedAt, Date.now());
}

async function main() {
  const checks: [string, () => Promise<string[]>][] = [
    ['page', checkPage],
    ...LEAGUES.map((l): [string, () => Promise<string[]>] => [l.id, () => checkLeague(l)]),
  ];
  for (const [name, check] of checks) {
    const problems = await check().catch((e: unknown) => [String(e)]);
    console.log(`${problems.length ? '❌' : '✅'} ${name}`);
    for (const p of problems) console.error(`   ${p}`);
    if (problems.length) process.exitCode = 1;
  }
}

if (process.argv[1] === import.meta.filename) await main();
