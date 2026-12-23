/**
 * How soon the circle would close if every game were a coin flip: replays each season's real
 * schedule with random winners and writes data/coin-flips.json. The random numbers are seeded, so
 * the same schedules give the same file. Needs the season files (`pnpm data`).
 *
 *   pnpm data:coin-flips
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  bit,
  findHamiltonianCycle,
  MLB,
  NBA,
  NFL,
  NHL,
  parseSeasonData,
  PLL,
  stronglyConnectedComponents,
  WLL,
  WNBA,
  type CoinFlips,
} from '@sports-parity/core';
import { COIN_FLIPS } from './history';

const PER_SEASON = 200;
/** A search that runs this long is restarted with the teams shuffled, which usually settles it. */
const BUDGET = 50_000;
const TRIES = 10;

/** Mulberry32: a small seeded generator, uniform in [0, 1). */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

let unsettled = 0;

interface Win {
  step: number;
  winner: number;
  loser: number;
}

function hasCircle(n: number, wins: readonly Win[], random: () => number): boolean {
  const name = Array.from({ length: n }, (_, i) => i);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const out = new Uint32Array(n);
    const inn = new Uint32Array(n);
    for (const { winner, loser } of wins) {
      out[name[winner]!]! |= bit(name[loser]!);
      inn[name[loser]!]! |= bit(name[winner]!);
    }
    if (stronglyConnectedComponents(out).length > 1) return false;
    const found = findHamiltonianCycle(out, inn, { budget: BUDGET });
    if (found.kind !== 'unknown') return found.kind === 'found';
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [name[i], name[j]] = [name[j]!, name[i]!];
    }
  }
  // A circle that exists almost always turns up by now, so call it none. Rare enough (the count is
  // printed) that being wrong could only nudge a season or two by a week.
  unsettled++;
  return false;
}

const results: Record<string, CoinFlips> = {};
for (const league of [NFL, PLL, NBA, WNBA, NHL, MLB, WLL]) {
  const dir = join(import.meta.dirname, '../apps/web/public/data', league.id);
  const read = async (file: string): Promise<unknown> =>
    JSON.parse(await readFile(join(dir, `${file}.json`), 'utf8'));
  const index = (await read('index')) as { seasons: { season: string }[] };
  const random = seeded(1);
  const closedAt: number[] = [];
  let simulated = 0;
  let longest = 0;
  for (const { season } of index.seasons) {
    const data = parseSeasonData(await read(season));
    const games = data.games.filter(
      (g) => league.defaultGameTypes.includes(g.gameType) && g.status !== 'cancelled',
    );
    if (games.length === 0) continue;
    const team = new Map(data.teams.map((t, i) => [t.franchiseId, i]));
    const periods = [...new Set(games.map((g) => g.period.index))].sort((a, b) => a - b);
    longest = Math.max(longest, periods.length);
    for (let i = 0; i < PER_SEASON; i++) {
      const wins = games.map((g): Win => {
        const [winner, loser] = random() < 0.5 ? [g.home, g.away] : [g.away, g.home];
        const step = periods.indexOf(g.period.index) + 1;
        return { step, winner: team.get(winner)!, loser: team.get(loser)! };
      });
      // Wins only add up, so the first step with a circle can be found by halving.
      let low = 1;
      let high = periods.length + 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        const played = wins.filter((w) => w.step <= middle);
        if (hasCircle(data.teams.length, played, random)) high = middle;
        else low = middle + 1;
      }
      simulated++;
      if (low <= periods.length) closedAt.push(low);
    }
  }
  results[league.id] = {
    seasons: simulated,
    closedBy: Array.from({ length: longest }, (_, i) => closedAt.filter((s) => s <= i + 1).length),
  };
  console.log(league.id, results[league.id]);
}
console.log(`${unsettled} searches given up on`);
await writeFile(COIN_FLIPS, `${JSON.stringify(results, null, 2)}\n`);
