import type { Game } from '@sports-parity/core';
import { describe, expect, it } from 'vitest';
import { staleScores } from './check-site';

const KICKOFF = Date.parse('2026-11-15T18:00:00Z');
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const game = (status: Game['status']): Game => ({
  id: 'det-ne',
  gameType: 'regular',
  period: { index: 10, label: 'Week 10' },
  scheduledAt: new Date(KICKOFF).toISOString(),
  status,
  home: 'NE',
  away: 'DET',
  neutralSite: false,
  sourceIds: {},
});
const check = (status: Game['status'], now: number, age: number | null) =>
  staleScores([game(status)], age === null ? null : new Date(now - age).toISOString(), now);

describe('staleScores', () => {
  it('expects a check within half an hour during a game', () => {
    const now = KICKOFF + 2 * HOUR;
    expect(check('in_progress', now, 5 * MINUTE)).toEqual([]);
    expect(check('in_progress', now, 40 * MINUTE)).toEqual([
      'scores last checked 40 minutes ago, expected within 30 minutes',
    ]);
  });

  it('gives the first check after kickoff time to run', () => {
    expect(check('scheduled', KICKOFF + 10 * MINUTE, 2 * HOUR)).toEqual([]);
  });

  it('expects a check every few hours between games', () => {
    const now = KICKOFF - 48 * HOUR;
    expect(check('scheduled', now, 3 * HOUR)).toEqual([]);
    expect(check('scheduled', now, 5 * HOUR)).toHaveLength(1);
    expect(check('scheduled', now, null)).toEqual(['scores have never been checked']);
  });

  it('expects nothing out of season', () => {
    expect(check('final', KICKOFF + 60 * 24 * HOUR, 50 * 24 * HOUR)).toEqual([]);
  });

  it('notices a game that never got a result, but not a cancelled one', () => {
    const now = KICKOFF + 13 * HOUR;
    expect(check('scheduled', now, HOUR)).toEqual(['no final result for det-ne']);
    expect(check('cancelled', now, HOUR)).toEqual([]);
  });
});
