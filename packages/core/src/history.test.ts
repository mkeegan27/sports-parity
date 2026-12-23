import { describe, expect, it } from 'vitest';
import { seasonHistory } from './history';
import type { Game, SeasonData } from './schema';

/** [week, home, away, winner]; no winner means the game hasn't been played. */
type Row = [number, string, string, string?];

/** Each row kicks off a day after the one before. */
function season(rows: Row[], gameType = 'regular'): SeasonData {
  const names = [...new Set(rows.flatMap(([, h, a]) => [h, a]))].sort();
  const games = rows.map(([week, home, away, winner], i) => ({
    id: `g${i}`,
    gameType,
    period: { index: week, label: `Week ${week}` },
    scheduledAt: new Date(Date.UTC(2025, 8, 1 + i)).toISOString(),
    home,
    away,
    status: winner ? 'final' : 'scheduled',
    score: winner ? { home: winner === home ? 21 : 7, away: winner === away ? 21 : 7 } : undefined,
  }));
  return {
    season: '2025',
    teams: names.map((franchiseId) => ({ franchiseId, nickname: `${franchiseId}s` })),
    games: games as unknown as Game[],
  } as unknown as SeasonData;
}

const history = (rows: Row[]) => seasonHistory(season(rows), ['regular']);

const CIRCLE: Row[] = [
  [3, 'A', 'B', 'A'],
  [4, 'B', 'C', 'B'],
  [6, 'A', 'C', 'C'],
];

describe('seasonHistory', () => {
  it('names the closing game and the teams it was waiting on', () => {
    expect(history(CIRCLE)).toEqual({
      season: '2025',
      outcome: 'closed',
      // Third week played, though the league numbers it 6.
      closed: {
        step: 3,
        label: 'Week 6',
        game: { winner: 'Cs', winnerId: 'C', loser: 'As', score: [21, 7] },
      },
      holdouts: [
        { franchiseId: 'C', nickname: 'Cs', why: 'winless', record: '0–1' },
        { franchiseId: 'A', nickname: 'As', why: 'unbeaten', record: '1–0' },
      ],
      again: null,
    });
  });

  it('counts a second circle only from games after the first closed', () => {
    const again: Row[] = [
      [7, 'B', 'A', 'B'],
      [8, 'C', 'B', 'C'],
    ];
    expect(history([...CIRCLE, ...again])?.again).toBeNull();
    expect(history([...CIRCLE, ...again, [9, 'A', 'C', 'A']])?.again).toEqual({
      step: 6,
      label: 'Week 9',
    });
  });

  it('is open while games are left, and never once they run out', () => {
    const start = CIRCLE.slice(0, 2);
    expect(history([...start, [6, 'A', 'C']])?.outcome).toBe('open');
    const never = history([...start, [6, 'A', 'C', 'A']]);
    expect(never?.outcome).toBe('never');
    expect(never?.holdouts.map((h) => `${h.nickname} ${h.record}`)).toEqual(['Cs 0–2', 'As 2–0']);
  });

  it('has nothing to say about a season whose games don’t count', () => {
    expect(seasonHistory(season(CIRCLE, 'tournament'), ['regular'])).toBeNull();
  });

  it('counts the groups a split schedule kept apart', () => {
    const split: Row[] = [
      [1, 'A', 'B', 'A'],
      [2, 'A', 'B', 'B'],
      [1, 'C', 'D', 'C'],
      [2, 'C', 'D', 'D'],
    ];
    expect(history(split)).toMatchObject({ outcome: 'never', holdouts: [], groups: 2 });
    expect(history([...split, [3, 'A', 'C', 'A']])).not.toHaveProperty('groups');
  });
});
