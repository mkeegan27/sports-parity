import { buildWinGraph, proveBetter, type Game, type SeasonTeam } from '@sports-parity/core';
import { describe, expect, it } from 'vitest';
import { boldestClaim, makeReel, randomClaim, recordText, shareText, whyNoProof, winScore } from './proof';

const NAMES = ['Dolphins', 'Jets', '49ers', 'Rams'];
const teams = NAMES.map(
  (nickname): SeasonTeam => ({
    franchiseId: nickname,
    abbr: nickname.slice(0, 3),
    name: nickname,
    nickname,
    colors: { primary: '#000000', secondary: '#ffffff' },
    groups: [],
  }),
);

const season = (...results: [string, string, number, number, Partial<Game>?][]) => {
  const games = results.map(
    ([home, away, h, a, extra], i): Game => ({
      id: `${i}`,
      gameType: 'regular',
      period: { index: 1, label: 'Week 1' },
      scheduledAt: '2026-09-10T20:20:00-04:00',
      status: 'final',
      home,
      away,
      neutralSite: false,
      score: { home: h, away: a },
      sourceIds: {},
      ...extra,
    }),
  );
  return {
    graph: buildWinGraph(NAMES, games, { gameTypes: ['regular'] }),
    games: new Map(games.map((g) => [g.id, g])),
  };
};

describe('boldestClaim', () => {
  it('picks the widest gap in record that has a proof', () => {
    // The Dolphins (1–1) reach the 49ers (2–1) through the Jets; the winless Rams reach nobody.
    const { graph, games } = season(
      ['Dolphins', 'Jets', 10, 7],
      ['Jets', '49ers', 10, 7],
      ['49ers', 'Dolphins', 30, 0],
      ['49ers', 'Rams', 30, 0],
    );
    expect(boldestClaim(graph, games)).toMatchObject({ from: 0, to: 2 });
  });

  it('is null when no worse team can prove anything', () => {
    const { graph, games } = season(['49ers', 'Rams', 30, 0]);
    expect(boldestClaim(graph, games)).toBeNull();
  });
});

describe('words', () => {
  const { graph, games } = season(
    ['Dolphins', 'Jets', 28, 25],
    ['49ers', 'Jets', 20, 23, { outcome: 'overtime' }],
    ['49ers', 'Rams', 9, 9],
  );
  const proof = proveBetter(graph, games, 0, 2)!;

  it('puts the winner’s points first and mentions overtime', () => {
    expect(proof.map((e) => winScore(e, games))).toEqual(['28–25', '23–20 in overtime']);
  });

  it('shows ties in a record only when there are some', () => {
    expect(graph.records.map(recordText)).toEqual(['1–0', '1–1', '0–1–1', '0–0–1']);
  });

  it('spells the chain out in the shared text', () => {
    expect(shareText(proof, teams, graph.records)).toBe(
      'The Dolphins (1–0) are better than the 49ers (0–1–1). ' +
        'Proof: Dolphins beat Jets beat 49ers.',
    );
    expect(shareText(proof.slice(0, 1), teams, graph.records)).toMatch(/They beat them\.$/);
  });

  it('says why there is no proof', () => {
    expect(whyNoProof(graph, teams, 3, 0, false)).toBe('The Rams haven’t beaten anyone yet.');
    expect(whyNoProof(graph, teams, 1, 0, false)).toBe('Nobody has beaten the Dolphins yet.');
    expect(whyNoProof(graph, teams, 1, 0, true)).toBe('Nobody beat the Dolphins.');
  });
});

describe('randomClaim', () => {
  it('only offers pairs with a proof, and never the pair on show', () => {
    // Dolphins over Jets over 49ers: three claims hold, and the Rams haven't played.
    const { graph, games } = season(['Dolphins', 'Jets', 10, 7], ['Jets', '49ers', 10, 7]);
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const pair = randomClaim(graph, games, { from: 0, to: 1 }, () => (i % 100) / 100)!;
      seen.add(`${pair.from}-${pair.to}`);
    }
    expect([...seen].sort()).toEqual(['0-2', '1-2']);
  });

  it('is null when the pair on show is the only one', () => {
    const { graph, games } = season(['Dolphins', 'Jets', 10, 7]);
    expect(randomClaim(graph, games, { from: 0, to: 1 })).toBeNull();
  });
});

describe('makeReel', () => {
  it('runs from one team to the other, with no name twice in a row', () => {
    const { names } = makeReel(teams, 0, 2, 12, 500);
    expect(names).toHaveLength(14);
    expect([names[0], names.at(-1)]).toEqual(['Dolphins', '49ers']);
    expect(names.every((name, i) => name !== names[i - 1])).toBe(true);
  });

  it('spins even when it lands where it started', () => {
    const { names } = makeReel(teams, 1, 1, 3, 500);
    expect([names[0], names.at(-1)]).toEqual(['Jets', 'Jets']);
    expect(names).toHaveLength(5);
  });
});
