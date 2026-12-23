/**
 * Regression test over real NBA and WNBA history. Needs generated data (`pnpm data:nba`,
 * `pnpm data:wnba`); skipped when it's missing. CI generates it before running tests.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gamesAwayByPeriod, NBA, parseSeasonData, WNBA } from '@sports-parity/core';
import type { LeagueHistory, SeasonData } from '@sports-parity/core';
import { describe, expect, it } from 'vitest';
import { ROOT } from './files';

const file = (league: string, name: string) =>
  join(ROOT, 'apps/web/public/data', league, `${name}.json`);
const read = (league: string, name: string): unknown =>
  JSON.parse(readFileSync(file(league, name), 'utf8'));
const season = (league: string, name: string): SeasonData => parseSeasonData(read(league, name));

describe.skipIf(!existsSync(file('nba', '2025-26')))('NBA history', () => {
  const history = () => (read('nba', 'history') as LeagueHistory).seasons;
  const row = (name: string) => history().find((s) => s.season === name)!;

  it('every season since 2001-02 closed a circle, all within seven weeks', () => {
    const past = history().filter((s) => s.season < '2026-27');
    expect(past).toHaveLength(25);
    expect(past.filter((s) => s.outcome !== 'closed')).toEqual([]);
    expect(Math.max(...past.map((s) => s.closed!.step))).toBe(7);
  });

  it('2015-16 waited for the Warriors’ first loss', () => {
    expect(row('2015-16').closed).toMatchObject({
      label: 'Week 7',
      game: { winner: 'Bucks', loser: 'Warriors', score: [108, 95] },
    });
    expect(row('2015-16').holdouts).toMatchObject([{ nickname: 'Warriors', record: '22–0' }]);
  });

  it('2009-10 waited for the Nets’ first win', () => {
    expect(row('2009-10').closed).toMatchObject({ game: { winner: 'Nets', loser: 'Bobcats' } });
  });

  it('has every game of a normal season: 82 for each of 30 teams', () => {
    const { teams, games } = season('nba', '2025-26');
    const played = games.filter((g) => g.status === 'final');
    for (const { franchiseId: t } of teams)
      expect(
        played.filter((g) => g.home === t || g.away === t),
        t,
      ).toHaveLength(82);
    expect(teams).toHaveLength(NBA.maxTeams);
  });

  it('proves games away for every week of a season', () => {
    const data = season('nba', '2015-16');
    const weeks = [...new Set(data.games.map((g) => g.period.index))];
    const away = [...gamesAwayByPeriod(data, NBA.defaultGameTypes, weeks)];
    expect(away.slice(0, 7)).toEqual([13, 3, 2, 2, 2, 1, 0]);
  });
});

describe.skipIf(!existsSync(file('wnba', '2026')))('WNBA history', () => {
  it('every season since 2002 closed a circle', () => {
    const { seasons } = read('wnba', 'history') as LeagueHistory;
    const past = seasons.filter((s) => s.season <= '2026');
    expect(past).toHaveLength(25);
    expect(past.filter((s) => s.outcome !== 'closed')).toEqual([]);
  });

  it('stays within the league’s size', () => {
    expect(season('wnba', '2002').teams).toHaveLength(WNBA.maxTeams);
    expect(season('wnba', '2026').teams).toHaveLength(15);
  });
});
