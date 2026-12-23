import { describe, expect, it } from 'vitest';
import { analyzeSeason, closingGame } from './analysis';
import type { WinEdge } from './graph/winGraph';
import type { Game, SeasonData } from './schema';

const win = (winner: number, loser: number, gameId: string): WinEdge => ({
  winner,
  loser,
  gameId,
  simulated: false,
});

describe('closingGame', () => {
  const games = new Map([
    ['w1-a', { scheduledAt: '2025-09-07T17:00:00Z' }],
    ['w1-b', { scheduledAt: '2025-09-07T20:25:00Z' }],
    ['w2-a', { scheduledAt: '2025-09-14T17:00:00Z' }],
    ['w3-a', { scheduledAt: '2025-09-21T17:00:00Z' }],
    ['w4-a', { scheduledAt: '2025-09-28T17:00:00Z' }],
  ]);

  it('picks the link whose first win came last', () => {
    // Circle 0 -> 1 -> 2 -> 0. The 2 -> 0 link first appeared in week 2; 0 -> 1 had an earlier
    // win (week 1) and a later rematch (week 4) that must not count.
    const edges = [
      win(0, 1, 'w4-a'),
      win(0, 1, 'w1-a'),
      win(1, 2, 'w1-b'),
      win(2, 0, 'w2-a'),
      win(1, 0, 'w3-a'), // not a circle link
    ];
    expect(closingGame({ edges }, [0, 1, 2], games)).toEqual(win(2, 0, 'w2-a'));
    // The same circle read from another starting team gives the same answer.
    expect(closingGame({ edges }, [2, 0, 1], games)).toEqual(win(2, 0, 'w2-a'));
  });

  it('breaks kickoff ties by game id, and returns null when a link is missing', () => {
    const tied = new Map([
      ['b', { scheduledAt: '2025-09-07T17:00:00Z' }],
      ['a', { scheduledAt: '2025-09-07T17:00:00Z' }],
    ]);
    const edges = [win(0, 1, 'a'), win(1, 0, 'b')];
    expect(closingGame({ edges }, [0, 1], tied)?.gameId).toBe('b');
    expect(closingGame({ edges: [win(0, 1, 'a')] }, [0, 1], tied)).toBeNull();
  });

  it('compares kickoffs as instants, whatever offset they are written in', () => {
    const mixed = new Map([
      ['early', { scheduledAt: '2025-11-16T18:00:00Z' }], // 1 PM Eastern
      ['late', { scheduledAt: '2025-11-16T16:25:00-05:00' }],
    ]);
    const edges = [win(0, 1, 'early'), win(1, 0, 'late')];
    expect(closingGame({ edges }, [0, 1], mixed)?.gameId).toBe('late');
  });
});

describe('analyzeSeason closing week', () => {
  const teams = ['A', 'B', 'C', 'D'];
  /** `home` beat `away`. */
  const game = (
    id: string,
    week: number,
    scheduledAt: string,
    home: string,
    away: string,
  ): Game => ({
    id,
    gameType: 'regular',
    period: { index: week, label: `Week ${week}` },
    scheduledAt,
    status: 'final',
    home,
    away,
    neutralSite: false,
    score: { home: 1, away: 0 },
    sourceIds: {},
  });
  const season = (sunday: Game, monday: Game): SeasonData => ({
    schemaVersion: 1,
    league: 'nfl',
    season: '2025',
    generatedAt: '2025-12-01T00:00:00Z',
    sources: [],
    teams: teams.map((t) => ({
      franchiseId: t,
      abbr: t,
      name: t,
      nickname: t,
      colors: { primary: '#000000', secondary: '#ffffff' },
      groups: [],
    })),
    games: [
      game('ab', 1, '2025-09-07T17:00:00Z', 'A', 'B'),
      game('bc', 1, '2025-09-07T17:00:00Z', 'B', 'C'),
      game('cd', 1, '2025-09-07T17:00:00Z', 'C', 'D'),
      game('db', 1, '2025-09-07T17:00:00Z', 'D', 'B'),
      game('ac', 1, '2025-09-07T17:00:00Z', 'A', 'C'),
      sunday,
      monday,
    ],
  });

  // Either result closes a circle by itself: D over A makes A-B-C-D, B over A makes A-C-D-B.
  it.each([
    ['D', 'B'],
    ['B', 'D'],
  ])('credits the first result to close a circle (%s on Sunday, %s on Monday)', (first, second) => {
    const data = season(
      game('sunday', 2, '2025-09-14T17:00:00Z', first, 'A'),
      game('monday', 2, '2025-09-16T00:15:00Z', second, 'A'),
    );
    const analysis = analyzeSeason(data, { gameTypes: ['regular'] });
    const closed = analysis.periods.at(-1)!;
    const games = new Map(data.games.map((g) => [g.id, g]));
    expect(analysis.closedAt?.periodIndex).toBe(2);
    expect(closingGame(closed.graph, closed.order, games)?.gameId).toBe('sunday');
  });
});
