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
  hasCircle,
  MLB,
  NBA,
  NFL,
  NHL,
  parseSeasonData,
  PLL,
  seeded,
  WLL,
  WNBA,
  type CoinFlips,
} from '@sports-parity/core';
import { COIN_FLIPS } from './history';

const PER_SEASON = 200;

let unsettled = 0;

interface Win {
  step: number;
  pair: [number, number];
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
        return { step, pair: [team.get(winner)!, team.get(loser)!] };
      });
      // Wins only add up, so the first step with a circle can be found by halving.
      let low = 1;
      let high = periods.length + 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        const played = wins.filter((w) => w.step <= middle).map((w) => w.pair);
        const circle = hasCircle(data.teams.length, played, { random });
        // A circle that exists almost always turns up in time, so call it none. Rare enough (the
        // count is printed) that being wrong could only nudge a season or two by a week.
        if (circle === null) unsettled++;
        if (circle) high = middle;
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
