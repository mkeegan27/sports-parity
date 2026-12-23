import { parseSeasonData, type Game } from '@sports-parity/core';
import { describe, expect, it } from 'vitest';
import { parseEspnScoreboard, reconcileEspn } from '../espn';
import { espnEvent } from '../espn/fixtures';
import { buildNhlSeason, MATCHUP_SOURCE, matchupId, nhlFromEspn } from './index';

const COLUMNS =
  'game_id,game_type,game_time,home_team_abbr,away_team_abbr,home_score,away_score,game_state,shootout';
const build = (season: number, ...rows: string[]) =>
  parseSeasonData(buildNhlSeason([COLUMNS, ...rows].join('\n'), season, '2026-12-23T00:00:00Z'));

describe('buildNhlSeason', () => {
  it('keeps the regular season, with results only for finished games', () => {
    const { season, games } = build(
      2027,
      '1,R,2026-10-06T23:00:00Z,TOR,BOS,3,2,OFF,true',
      '2,R,2026-10-07T23:00:00Z,BOS,TOR,4,1,FINAL,false',
      '3,R,2026-12-24T00:00:00Z,TOR,BOS,,,FUT,false',
      '4,P,2027-04-20T23:00:00Z,TOR,BOS,,,FUT,false',
    );
    expect(season).toBe('2026-27');
    expect(games).toMatchObject([
      { id: 'nhl_1', status: 'final', score: { home: 3, away: 2 }, outcome: 'shootout' },
      { id: 'nhl_2', status: 'final', score: { home: 4, away: 1 } },
      { id: 'nhl_3', status: 'scheduled', sourceIds: { matchup: '20261223-BOS-TOR' } },
    ]);
    // The source doesn't say whether game 2 went to overtime, so neither do we.
    expect(games[1]!.outcome).toBeUndefined();
  });

  it('keeps the Thrashers and Jets as one franchise, and Utah apart from the Coyotes', () => {
    const ids = (season: number, home: string) => {
      const { teams } = build(
        season,
        `1,R,${season - 1}-10-08T23:00:00Z,${home},BOS,3,2,OFF,false`,
      );
      return teams.filter((t) => t.franchiseId !== 'BOS').map((t) => [t.franchiseId, t.name]);
    };
    expect(ids(2011, 'ATL')).toEqual([['WPG', 'Atlanta Thrashers']]);
    expect(ids(2012, 'WPG')).toEqual([['WPG', 'Winnipeg Jets']]);
    expect(ids(2014, 'PHX')).toEqual([['ARI', 'Phoenix Coyotes']]);
    expect(ids(2025, 'UTA')).toEqual([['UTA', 'Utah Hockey Club']]);
  });
});

describe('live NHL results', () => {
  const season = build(2027, '9,R,2026-12-24T00:00:00Z,TBL,NJD,,,FUT,false');
  const live = (o: Partial<Parameters<typeof espnEvent>[0]>) =>
    reconcileEspn(
      season,
      parseEspnScoreboard(
        {
          events: [
            espnEvent({
              id: '4017',
              date: '2026-12-24T00:00Z',
              home: ['TB', 3],
              away: ['NJ', 2],
              name: 'STATUS_IN_PROGRESS',
              state: 'in',
              ...o,
            }),
          ],
        },
        nhlFromEspn,
        'hockey',
      ),
      MATCHUP_SOURCE,
      (g) => matchupId(g.update.scheduledAt, g.home, g.away),
    );

  it('match by day and teams, and know a period from an overtime', () => {
    const { changed, rejected } = live({ period: 3, clock: '4:10' });
    expect(rejected).toEqual([]);
    expect(changed[0]).toMatchObject({ id: 'nhl_9', live: { period: 'P3', clock: '4:10' } });
    expect(live({ period: 4 }).changed[0]!.live!.period).toBe('OT');
    expect(live({ period: 5 }).changed[0]!.live!.period).toBe('SO');
  });

  it('say how a finished game ended', () => {
    const outcome = (period: number): Game['outcome'] =>
      live({ name: 'STATUS_FINAL', state: 'post', completed: true, period }).changed[0]!.outcome;
    expect([3, 4, 5].map(outcome)).toEqual(['regulation', 'overtime', 'shootout']);
  });

  it('reject a game on another day', () => {
    expect(live({ date: '2026-12-26T00:00Z' }).rejected).toHaveLength(1);
  });
});
