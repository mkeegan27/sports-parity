import { parseSeasonData } from '@sports-parity/core';
import { describe, expect, it } from 'vitest';
import { buildHoopsSeason, hoopsSeasonKey } from './index';

const COLUMNS = [
  'id',
  'date',
  'season_type',
  'type_id',
  'status_type_name',
  'status_period',
  'neutral_site',
  'home_id',
  'home_display_name',
  'home_name',
  'home_score',
  'away_id',
  'away_display_name',
  'away_name',
  'away_score',
];
const NAMES: Record<string, [string, string]> = {
  2: ['Boston Celtics', 'Celtics'],
  3: ['NO/Oklahoma City\n Hornets', 'Hornets'],
  18: ['New York Knicks', 'Knicks'],
  25: ['Seattle SuperSonics', 'SuperSonics'],
  98: ['Team East', 'East'],
};

/** One row of a schedule file: a final unless said otherwise. */
function row(id: string, date: string, home: string, away: string, over = {}): string {
  const fields: Record<string, string> = {
    id,
    date,
    season_type: '2',
    type_id: '1',
    status_type_name: 'STATUS_FINAL',
    status_period: '4.0',
    neutral_site: 'false',
    home_id: home,
    home_display_name: NAMES[home]![0],
    home_name: NAMES[home]![1],
    home_score: '101',
    away_id: away,
    away_display_name: NAMES[away]![0],
    away_name: NAMES[away]![1],
    away_score: '99',
    ...over,
  };
  return COLUMNS.map((c) => `"${fields[c]}"`).join(',');
}
const build = (season: number, ...rows: string[]) =>
  parseSeasonData(
    buildHoopsSeason(
      'nba',
      [COLUMNS.join(','), ...rows].join('\n'),
      season,
      '2026-12-23T00:00:00Z',
    ),
  );

describe('buildHoopsSeason', () => {
  it('numbers Monday-to-Sunday weeks by US Eastern day, skipping weeks off', () => {
    const { games } = build(
      2007,
      row('3', '2006-11-20T00:30Z', '2', '18'), // Sunday evening in New York
      row('1', '2006-11-01T00:00Z', '2', '18'),
      row('4', '2006-11-21T00:30Z', '18', '2'), // Monday evening
      row('2', '2006-11-06T01:00Z', '18', '2'),
    );
    expect(games.map((g) => [g.id, g.period.label])).toEqual([
      ['nba_1', 'Week 1'],
      ['nba_2', 'Week 1'],
      ['nba_3', 'Week 2'],
      ['nba_4', 'Week 3'],
    ]);
  });

  it('keeps only games that count in the standings, once each', () => {
    const { games } = build(
      2007,
      row('1', '2006-11-01T00:00Z', '2', '18'),
      row('2', '2006-11-01T00:00Z', '2', '18'), // listed twice
      row('3', '2006-11-02T00:00Z', '2', '18', { season_type: '3' }), // playoffs
      row('4', '2006-11-03T00:00Z', '2', '18', { type_id: '39' }), // cup final
      row('5', '2006-11-04T00:00Z', '98', '18'), // exhibition
      row('6', '2006-11-05T00:00Z', '2', '18', { status_type_name: 'STATUS_POSTPONED' }),
    );
    expect(games.map((g) => g.id)).toEqual(['nba_1']);
  });

  it('gives results only to finished games', () => {
    const { games } = build(
      2007,
      row('1', '2006-11-01T00:00Z', '2', '18', { status_period: '6.0' }),
      row('2', '2006-11-02T00:00Z', '2', '18', {
        status_type_name: 'STATUS_SCHEDULED',
        home_score: '0',
        away_score: '0',
      }),
    );
    expect(games[0]).toMatchObject({
      status: 'final',
      score: { home: 101, away: 99 },
      outcome: 'overtime',
      sourceIds: { espn: '1' },
    });
    expect(games[1]!.status).toBe('scheduled');
    expect(games[1]!.score).toBeUndefined();
  });

  it('names a franchise for its time and keeps one identity through a move', () => {
    const { season, teams } = build(2007, row('1', '2006-11-01T00:00Z', '25', '3'));
    expect(season).toBe('2006-07');
    expect(teams).toMatchObject([
      { franchiseId: 'NO', abbr: 'NO', name: 'NO/Oklahoma City Hornets' },
      { franchiseId: 'OKC', abbr: 'SEA', name: 'Seattle SuperSonics' },
    ]);
  });
});

it('names seasons as each league does', () => {
  expect(hoopsSeasonKey('nba', 2000)).toBe('1999-00');
  expect(hoopsSeasonKey('wnba', 2026)).toBe('2026');
});
