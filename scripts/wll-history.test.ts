import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildWllSeason, parseCuratedCsv } from '@sports-parity/adapters';
import { parseSeasonData, seasonHistory, WLL, type GameType } from '@sports-parity/core';
import { describe, expect, it } from 'vitest';
import { ROOT } from './files';

const rows = parseCuratedCsv(readFileSync(join(ROOT, 'data/wll/results.csv'), 'utf8'));

/** Published standings: wins, losses, goals for, goals against. */
type Line = [number, number, number, number];
const STANDINGS: [string, number, GameType, Record<string, Line>][] = [
  [
    '2025 round robin',
    2025,
    'tournament',
    { BOS: [2, 1, 53, 47], NY: [2, 1, 48, 47], CAL: [1, 2, 41, 44], MD: [1, 2, 39, 43] },
  ],
  [
    '2026 round robin',
    2026,
    'tournament',
    { CAL: [2, 1, 53, 42], NY: [2, 1, 39, 39], BOS: [1, 2, 51, 52], MD: [1, 2, 48, 58] },
  ],
  [
    '2026 summer season',
    2026,
    'regular',
    { CAL: [3, 1, 71, 51], MD: [3, 1, 65, 61], NY: [2, 2, 53, 54], BOS: [0, 4, 53, 76] },
  ],
];

describe('WLL', () => {
  for (const [name, season, type, expected] of STANDINGS) {
    it(`the ${name} matches its standings`, () => {
      const games = parseSeasonData(
        buildWllSeason(rows, season, '2026-12-23T00:00:00Z'),
      ).games.filter((g) => g.gameType === type);
      // A Championship Series is six round-robin games, then its semifinal and final.
      const table: Record<string, Line> = {};
      for (const g of type === 'tournament' ? games.slice(0, 6) : games) {
        const { home, away } = g.score!;
        for (const [team, us, them] of [
          [g.home, home, away],
          [g.away, away, home],
        ] as const) {
          const t = (table[team] ??= [0, 0, 0, 0]);
          t[us > them ? 0 : 1]++;
          t[2] += us;
          t[3] += them;
        }
      }
      expect(table).toEqual(expected);
    });
  }

  it('both seasons closed on the fifth day of games', () => {
    const closed = [2025, 2026].map(
      (s) => seasonHistory(buildWllSeason(rows, s, ''), WLL.defaultGameTypes)?.closed,
    );
    expect(closed).toMatchObject([
      { step: 5, label: 'Feb 15', game: { winner: 'Guard', loser: 'Charging' } },
      { step: 5, label: 'Mar 6', game: { winner: 'Guard', loser: 'Charm' } },
    ]);
  });
});
