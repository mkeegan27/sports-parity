import { describe, expect, it } from 'vitest';
import { closingOdds, homeWinChance, newSeason, rate } from './closingOdds';
import type { Game, SeasonData } from './schema';

/** [week, home, away, home score, away score]; no scores means it hasn't been played. */
type Row = [number, string, string] | [number, string, string, number, number];

function season(rows: Row[]): SeasonData {
  const names = [...new Set(rows.flatMap(([, h, a]) => [h, a]))].sort();
  return {
    season: '2025',
    teams: names.map((franchiseId) => ({ franchiseId })),
    games: rows.map(([week, home, away, h, a], i) => ({
      id: `g${i}`,
      gameType: 'regular',
      period: { index: week, label: `Week ${week}` },
      scheduledAt: new Date(Date.UTC(2025, 8, 1 + i)).toISOString(),
      home,
      away,
      neutralSite: true,
      status: h === undefined ? 'scheduled' : 'final',
      score: h === undefined ? undefined : { home: h, away: a },
    })),
  } as unknown as SeasonData;
}

const odds = (rows: Row[], options = {}) =>
  closingOdds(season(rows), { gameTypes: ['regular'], start: {}, ...options });
const game = (home: string, away: string, neutralSite = false) =>
  ({ home, away, neutralSite }) as Game;

describe('ratings', () => {
  it('favor the stronger team, and the home team between equals', () => {
    expect(homeWinChance({}, game('A', 'B', true))).toBe(0.5);
    expect(homeWinChance({}, game('A', 'B'))).toBeGreaterThan(0.5);
    expect(homeWinChance({ A: 1600, B: 1500 }, game('A', 'B', true))).toBeCloseTo(0.64, 2);
  });

  it('move more for a bigger win, and only for finals', () => {
    const after = (row: Row) => rate({}, season([row]).games).A;
    const close = after([1, 'A', 'B', 20, 17])!;
    expect(after([1, 'A', 'B', 30, 0])!).toBeGreaterThan(close);
    expect(close).toBeGreaterThan(1500);
    expect(after([1, 'A', 'B'])).toBeUndefined();
  });

  it('come back toward average between seasons', () => {
    expect(newSeason({ A: 1650, B: 1350 })).toEqual({ A: 1600, B: 1400 });
  });
});

describe('closingOdds', () => {
  // A beat B and B beat C, so the circle closes when C beats A.
  const chain: Row[] = [
    [1, 'A', 'B', 20, 17],
    [1, 'B', 'C', 20, 17],
  ];

  it('is the chance of the one result it needs', () => {
    const { periods, closer } = odds([...chain, [2, 'C', 'A']]);
    const ratings = rate({}, season(chain).games);
    expect(periods).toHaveLength(1);
    expect(periods[0]!.chance).toBeCloseTo(homeWinChance(ratings, game('C', 'A', true)), 1);
    expect(closer).toBe('g2');
  });

  it('spreads over the weeks left, and gives the same answer every time', () => {
    const rows: Row[] = [...chain, [2, 'C', 'A'], [3, 'A', 'C']];
    const { periods } = odds(rows);
    expect(periods.map((p) => p.label)).toEqual(['Week 2', 'Week 3']);
    expect(periods[1]!.chance).toBeGreaterThan(0.1);
    expect(periods[0]!.chance + periods[1]!.chance).toBeLessThan(1);
    expect(odds(rows)).toEqual(odds(rows));
  });

  it('looks back without using later results', () => {
    const played: Row[] = [...chain, [2, 'C', 'A', 35, 0]];
    const unplayed: Row[] = [...chain, [2, 'C', 'A']];
    expect(odds(played, { through: 1, nextOnly: true })).toEqual(odds(unplayed));
  });

  it('gives no chance, and no closer, when no result could do it', () => {
    expect(odds([...chain, [2, 'A', 'B']])).toEqual({
      periods: [{ periodIndex: 2, label: 'Week 2', chance: 0 }],
      closer: null,
    });
  });
});
