/**
 * Regression test over real NHL and MLB history. Needs generated data (`pnpm data:nhl`,
 * `pnpm data:mlb`); skipped when it's missing. CI generates it before running tests.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MLB, NHL, parseSeasonData, type LeagueHistory } from '@sports-parity/core';
import { describe, expect, it } from 'vitest';
import { ROOT } from './files';

const file = (league: string, name: string) =>
  join(ROOT, 'apps/web/public/data', league, `${name}.json`);
const read = (league: string, name: string): unknown =>
  JSON.parse(readFileSync(file(league, name), 'utf8'));
const history = (league: string, through: string) =>
  (read(league, 'history') as LeagueHistory).seasons.filter((s) => s.season <= through);
/** Games played by each team, fewest and most. */
function gamesEach(league: string, name: string) {
  const { teams, games } = parseSeasonData(read(league, name));
  const played = teams.map(
    ({ franchiseId: t }) => games.filter((g) => g.home === t || g.away === t).length,
  );
  return { teams: teams.length, fewest: Math.min(...played), most: Math.max(...played) };
}

describe.skipIf(!existsSync(file('nhl', '2025-26')))('NHL history', () => {
  it('closed every season but the two whose schedules kept groups of teams apart', () => {
    const past = history('nhl', '2025-26');
    expect(past).toHaveLength(17);
    const never = past.filter((s) => s.outcome !== 'closed');
    expect(never.map((s) => [s.season, s.groups])).toEqual([
      ['2012-13', 2], // Lockout: conferences played only themselves.
      ['2020-21', 4], // Pandemic: so did each division.
    ]);
    expect(Math.max(...past.map((s) => s.closed?.step ?? 0))).toBe(5);
  });

  it('has every game of a normal season', () => {
    expect(gamesEach('nhl', '2025-26')).toEqual({ teams: NHL.maxTeams, fewest: 82, most: 82 });
  });
});

describe.skipIf(!existsSync(file('mlb', '2026')))('MLB history', () => {
  it('closed every season but 2020, when each region kept to itself', () => {
    const past = history('mlb', '2026');
    expect(past).toHaveLength(29);
    const never = past.filter((s) => s.outcome !== 'closed');
    expect(never.map((s) => [s.season, s.groups])).toEqual([['2020', 3]]);
  });

  it('closes sooner since 2013, when the leagues began meeting all season', () => {
    const steps = (from: string, to: string) =>
      history('mlb', to)
        .filter((s) => s.season >= from && s.closed)
        .map((s) => s.closed!.step);
    expect(Math.min(...steps('1998', '2012'))).toBe(8);
    expect(Math.max(...steps('2013', '2026'))).toBe(5);
  });

  it('has every game of a normal season', () => {
    expect(gamesEach('mlb', '2025')).toEqual({ teams: MLB.maxTeams, fewest: 162, most: 162 });
  });
});
