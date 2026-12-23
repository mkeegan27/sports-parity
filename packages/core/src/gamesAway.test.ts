import { describe, expect, it } from 'vitest';
import { gamesAwayByPeriod } from './gamesAway';
import type { Game, SeasonData } from './schema';

/** [week, home, away, winner]; no winner means the game hasn't been played. */
type Row = [number, string, string, string?];

function season(rows: Row[]): SeasonData {
  const names = [...new Set(rows.flatMap(([, h, a]) => [h, a]))].sort();
  const games = rows.map(([week, home, away, winner], i) => ({
    id: `g${i}`,
    gameType: 'regular',
    period: { index: week, label: `Week ${week}` },
    home,
    away,
    status: winner ? 'final' : 'scheduled',
    score: winner ? { home: winner === home ? 1 : 0, away: winner === away ? 1 : 0 } : null,
  }));
  return {
    teams: names.map((franchiseId) => ({ franchiseId })),
    games: games as unknown as Game[],
  } as unknown as SeasonData;
}

const away = (rows: Row[], periods: number[]) => [
  ...gamesAwayByPeriod(season(rows), ['regular'], periods),
];

describe('gamesAwayByPeriod', () => {
  it('counts down as each needed result lands, and stays at 0 once closed', () => {
    const rows: Row[] = [
      [1, 'A', 'B', 'A'],
      [2, 'B', 'C', 'B'],
      [3, 'C', 'A', 'C'],
      [4, 'A', 'B', 'B'],
    ];
    expect(away(rows, [1, 2, 3, 4])).toEqual([2, 1, 0, 0]);
  });

  it('judges each week by what was known then, not by later results', () => {
    // After week 1 A > B > C > A was still open, though C lost in week 3.
    const rows: Row[] = [
      [1, 'A', 'B', 'A'],
      [2, 'B', 'C', 'B'],
      [3, 'C', 'A', 'A'],
    ];
    expect(away(rows, [1, 2, 3])).toEqual([2, 1, 'impossible']);
  });

  it('counts a game still to play in the current week', () => {
    const rows: Row[] = [
      [1, 'A', 'B', 'A'],
      [2, 'B', 'C', 'B'],
      [2, 'C', 'A'],
    ];
    expect(away(rows, [1, 2])).toEqual([2, 1]);
  });
});
