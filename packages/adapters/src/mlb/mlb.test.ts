import { parseSeasonData } from '@sports-parity/core';
import { expect, it } from 'vitest';
import { buildMlbSeason } from './index';

/** One line of a game log, up to the fields that are read. */
const line = (
  date: string,
  number: string,
  away: string,
  home: string,
  score: [number, number],
  light = 'N',
  completion = '',
) =>
  `"${date}","${number}","Mon","${away}","NL",1,"${home}","NL",1,${score.join(',')},54,"${light}","${completion}","","","X01",30000,150`;
const build = (season: number, ...lines: string[]) =>
  parseSeasonData(buildMlbSeason(lines.join('\r\n'), season, '2026-12-23T00:00:00Z'));

it('reads scores visitor first, and orders a day as it was played', () => {
  const { games } = build(
    2004,
    line('20040510', '0', 'NYN', 'MON', [2, 5]),
    line('20040510', '2', 'CHN', 'SFN', [1, 0], 'D'),
    line('20040510', '1', 'CHN', 'SFN', [3, 4], 'D'),
  );
  expect(games.map((g) => g.id)).toEqual([
    'mlb_20040510_CHN_SFN_1',
    'mlb_20040510_CHN_SFN_2',
    'mlb_20040510_NYN_MON_0',
  ]);
  expect(games[2]).toMatchObject({ away: 'NYM', home: 'WSH', score: { away: 2, home: 5 } });
});

it('counts a suspended game from the day it was finished', () => {
  const { games } = build(
    2021,
    line('20210411', '0', 'MIA', 'NYN', [5, 6], 'D', '20210831,NYC20,0,0,1'),
    line('20210412', '0', 'MIA', 'ATL', [5, 3]),
  );
  expect(games.map((g) => [g.id, g.period.label])).toEqual([
    ['mlb_20210412_MIA_ATL_0', 'Week 1'],
    ['mlb_20210411_MIA_NYN_0', 'Week 2'],
  ]);
});

it('names a franchise for its time', () => {
  const names = (season: number, code: string) =>
    build(season, line(`${season}0510`, '0', code, 'ATL', [2, 5])).teams.map((t) => [
      t.franchiseId,
      t.name,
    ]);
  expect(names(2004, 'MON')).toContainEqual(['WSH', 'Montreal Expos']);
  expect(names(2005, 'WAS')).toContainEqual(['WSH', 'Washington Nationals']);
  expect(names(2025, 'ATH')).toContainEqual(['ATH', 'Athletics']);
});
