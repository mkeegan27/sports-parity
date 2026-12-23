import type { SeasonHistory } from '@sports-parity/core';
import { describe, expect, it } from 'vitest';
import {
  allTimeStats,
  closedShare,
  closers,
  coinFlipMedian,
  longestShots,
  median,
  withSeason,
} from './history';

const row = (season: string, step: number | null, holdouts: string[] = []): SeasonHistory => ({
  season,
  outcome: step === null ? 'never' : 'closed',
  closed: step === null ? null : { step, label: `Week ${step}`, game: null },
  holdouts: holdouts.map((id) => ({
    franchiseId: id,
    nickname: id,
    why: 'winless',
    record: '0–9',
  })),
  again: null,
});

describe('allTimeStats', () => {
  const seasons = [
    row('2001', 10, ['Jets']),
    row('2002', null, ['Jets']),
    row('2003', 8, ['Colts']),
    row('2004', 12),
    { ...row('2005', null), outcome: 'open' as const },
  ];
  const stats = allTimeStats(seasons);

  it('leaves a season still being played out of the count', () => {
    expect(stats.settled).toBe(4);
    expect(stats.closed).toHaveLength(3);
    expect(closedShare(stats, 12).slice(7)).toEqual([0.25, 0.25, 0.5, 0.5, 0.75]);
  });

  it('finds the typical, earliest and latest closings', () => {
    expect(stats.typical).toBe(10);
    expect(stats.earliest).toEqual({ step: 8, seasons: ['2003'] });
    expect(stats.latest).toEqual({ step: 12, seasons: ['2004'] });
  });

  it('counts who held it up, in seasons that closed or never did', () => {
    expect(stats.waited).toBe(2);
    expect(stats.usualHoldouts).toEqual([{ nickname: 'Jets', seasons: ['2001', '2002'] }]);
  });

  it('has no typical week before anything has closed', () => {
    expect(allTimeStats([]).typical).toBeNull();
  });
});

it('takes medians that are real weeks', () => {
  expect(median([12, 8, 9, 15])).toBe(9);
  expect(coinFlipMedian({ seasons: 10, closedBy: [0, 4, 5, 9] })).toBe(3);
});

it('swaps in the current season without adding it twice', () => {
  const built = { seasons: [row('2025', 8), row('2026', null)], teams: [], coinFlips: null };
  const now = withSeason(built, row('2026', 10));
  expect(now.seasons.map((s) => [s.season, s.closed?.step])).toEqual([
    ['2025', 8],
    ['2026', 10],
  ]);
});

describe('the closers and the odds', () => {
  const won = (season: string, winnerId: string, chance?: number): SeasonHistory => ({
    ...row(season, 10),
    closed: {
      step: 10,
      label: 'Week 10',
      game: { winner: winnerId, winnerId, loser: 'X', score: [20, 17] },
      ...(chance === undefined ? {} : { chance }),
    },
  });
  const stats = allTimeStats([won('2001', 'NYJ', 0.3), won('2002', 'CIN'), won('2003', 'NYJ', 0.1)]);

  it('lists every team, the ones that closed it most often first', () => {
    const team = (franchiseId: string) => ({
      franchiseId,
      abbr: franchiseId,
      nickname: franchiseId,
      colors: { primary: '#000000', secondary: '#ffffff' },
    });
    const board = closers(stats, ['BUF', 'ARI', 'CIN', 'NYJ'].map(team));
    expect(board.map((c) => [c.team.abbr, c.seasons])).toEqual([
      ['NYJ', ['2001', '2003']],
      ['CIN', ['2002']],
      ['ARI', []],
      ['BUF', []],
    ]);
  });

  it('ranks the least likely closings, leaving out any without odds', () => {
    expect(longestShots(stats, 5).map((s) => s.season)).toEqual(['2003', '2001']);
  });

  it('keeps the odds when live results replace the current season', () => {
    const built = { seasons: [won('2026', 'LAC', 0.3)], teams: [], coinFlips: null };
    expect(withSeason(built, won('2026', 'LAC')).seasons[0]!.closed!.chance).toBe(0.3);
  });
});
