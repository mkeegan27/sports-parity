import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Game } from '../schema';
import { proveBetter } from './proof';
import { buildWinGraph } from './winGraph';

const game = (id: string, home: string, away: string, score: [number, number]): Game => ({
  id,
  gameType: 'regular',
  period: { index: 1, label: 'Week 1' },
  scheduledAt: '2026-09-10T20:20:00-04:00',
  status: 'final',
  home,
  away,
  neutralSite: false,
  score: { home: score[0], away: score[1] },
  sourceIds: {},
});

const TEAMS = ['A', 'B', 'C', 'D', 'E'];
const prove = (games: Game[], from: string, to: string, teams = TEAMS) =>
  proveBetter(
    buildWinGraph(teams, games, { gameTypes: ['regular'] }),
    new Map(games.map((g) => [g.id, g])),
    teams.indexOf(from),
    teams.indexOf(to),
  )?.map((e) => e.gameId) ?? null;

describe('proveBetter', () => {
  it('uses a head-to-head win when there is one', () => {
    const games = [game('ab', 'A', 'B', [7, 6]), game('ac', 'A', 'C', [40, 0])];
    expect(prove([...games, game('cb', 'C', 'B', [40, 0])], 'A', 'B')).toEqual(['ab']);
  });

  it('chains wins, whoever was at home', () => {
    const games = [game('ab', 'A', 'B', [20, 10]), game('bc', 'C', 'B', [3, 6])];
    expect(prove(games, 'A', 'C')).toEqual(['ab', 'bc']);
    expect(prove(games, 'C', 'A')).toBeNull();
  });

  it('picks the most lopsided of equally short chains', () => {
    const games = [
      game('ab', 'A', 'B', [21, 0]),
      game('bd', 'B', 'D', [7, 6]),
      game('ac', 'A', 'C', [14, 0]),
      game('cd', 'C', 'D', [14, 0]),
    ];
    expect(prove(games, 'A', 'D')).toEqual(['ac', 'cd']);
  });

  it('picks the most lopsided win when two teams met twice', () => {
    const games = [game('1', 'A', 'B', [7, 6]), game('2', 'B', 'A', [0, 30])];
    expect(prove(games, 'A', 'B')).toEqual(['2']);
  });

  it('a tie proves nothing, and neither does a team against itself', () => {
    expect(prove([game('ab', 'A', 'B', [10, 10])], 'A', 'B')).toBeNull();
    expect(prove([game('ab', 'A', 'B', [10, 0])], 'A', 'A')).toBeNull();
  });

  it('finds a valid, shortest chain exactly when one exists', () => {
    const teams = Array.from({ length: 32 }, (_, i) => `T${i}`);
    const team = fc.nat(31);
    const result = fc.tuple(team, team, fc.integer({ min: 1, max: 40 }));
    fc.assert(
      fc.property(fc.array(result, { maxLength: 90 }), team, team, (results, from, to) => {
        fc.pre(from !== to);
        const games = results
          .filter(([w, l]) => w !== l)
          .map(([w, l, by], i) => game(`${i}`, teams[w]!, teams[l]!, [by, 0]));
        const graph = buildWinGraph(teams, games, { gameTypes: ['regular'] });
        const chain = proveBetter(graph, new Map(games.map((g) => [g.id, g])), from, to);

        // Plain breadth-first distance, as an independent check.
        let reached = new Set([from]);
        let steps = 0;
        while (!reached.has(to)) {
          const wider = new Set(reached);
          for (const e of graph.edges) if (reached.has(e.winner)) wider.add(e.loser);
          if (wider.size === reached.size) break;
          reached = wider;
          steps++;
        }
        if (!reached.has(to)) return chain === null;
        return (
          chain !== null &&
          chain.length === steps &&
          chain[0]!.winner === from &&
          chain.at(-1)!.loser === to &&
          chain.every((e, i) => i === 0 || chain[i - 1]!.loser === e.winner)
        );
      }),
    );
  });
});
