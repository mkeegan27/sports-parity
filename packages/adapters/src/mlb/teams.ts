import type { SeasonTeam } from '@sports-parity/core';
import { era, teamIn, type Eras } from '../eras';

/** MLB franchises from 1998, when the league reached 30 teams. Colors are today's where they fit. */
const FRANCHISES: Eras = {
  ARI: [
    era(1998, 'ARI', 'Arizona', 'Diamondbacks', '5f259f', '00a3ad'),
    era(2007, 'ARI', 'Arizona', 'Diamondbacks', 'a71930', 'e3d4ad'),
  ],
  ATH: [
    era(1998, 'OAK', 'Oakland', 'Athletics', '003831', 'efb21e'),
    era(2025, 'ATH', '', 'Athletics', '003831', 'efb21e'),
  ],
  ATL: [era(1998, 'ATL', 'Atlanta', 'Braves', 'ce1141', '13274f')],
  BAL: [era(1998, 'BAL', 'Baltimore', 'Orioles', 'df4601', '000000')],
  BOS: [era(1998, 'BOS', 'Boston', 'Red Sox', 'bd3039', '0c2340')],
  CHC: [era(1998, 'CHC', 'Chicago', 'Cubs', '0e3386', 'cc3433')],
  CIN: [era(1998, 'CIN', 'Cincinnati', 'Reds', 'c6011f', '000000')],
  CLE: [
    era(1998, 'CLE', 'Cleveland', 'Indians', '0c2340', 'e31937'),
    era(2022, 'CLE', 'Cleveland', 'Guardians', '00385d', 'e50022'),
  ],
  COL: [era(1998, 'COL', 'Colorado', 'Rockies', '333366', 'c4ced4')],
  CWS: [era(1998, 'CWS', 'Chicago', 'White Sox', '27251f', 'c4ced4')],
  DET: [era(1998, 'DET', 'Detroit', 'Tigers', '0c2340', 'fa4616')],
  HOU: [
    era(1998, 'HOU', 'Houston', 'Astros', '002d62', 'b6985a'),
    era(2000, 'HOU', 'Houston', 'Astros', '9d3022', '000000'),
    era(2013, 'HOU', 'Houston', 'Astros', '002d62', 'eb6e1f'),
  ],
  KC: [era(1998, 'KC', 'Kansas City', 'Royals', '004687', 'bd9b60')],
  LAA: [
    era(1998, 'ANA', 'Anaheim', 'Angels', '003263', 'ba0021'),
    era(2005, 'LAA', 'Los Angeles', 'Angels', 'ba0021', '003263'),
  ],
  LAD: [era(1998, 'LAD', 'Los Angeles', 'Dodgers', '005a9c', 'ffffff')],
  MIA: [
    era(1998, 'FLA', 'Florida', 'Marlins', '00828a', '000000'),
    era(2012, 'MIA', 'Miami', 'Marlins', '00a3e0', 'ef3340'),
  ],
  MIL: [era(1998, 'MIL', 'Milwaukee', 'Brewers', '12284b', 'ffc52f')],
  MIN: [era(1998, 'MIN', 'Minnesota', 'Twins', '002b5c', 'd31145')],
  NYM: [era(1998, 'NYM', 'New York', 'Mets', '002d72', 'ff5910')],
  NYY: [era(1998, 'NYY', 'New York', 'Yankees', '0c2340', 'c4ced3')],
  PHI: [era(1998, 'PHI', 'Philadelphia', 'Phillies', 'e81828', '002d72')],
  PIT: [era(1998, 'PIT', 'Pittsburgh', 'Pirates', 'fdb827', '27251f')],
  SD: [
    era(1998, 'SD', 'San Diego', 'Padres', '002d62', 'e35625'),
    era(2020, 'SD', 'San Diego', 'Padres', '2f241d', 'ffc425'),
  ],
  SEA: [era(1998, 'SEA', 'Seattle', 'Mariners', '0c2c56', '005c5c')],
  SF: [era(1998, 'SF', 'San Francisco', 'Giants', 'fd5a1e', '27251f')],
  STL: [era(1998, 'STL', 'St. Louis', 'Cardinals', 'c41e3a', '0c2340')],
  TB: [
    era(1998, 'TB', 'Tampa Bay', 'Devil Rays', '00483a', '000000'),
    era(2008, 'TB', 'Tampa Bay', 'Rays', '092c5c', '8fbce6'),
  ],
  TEX: [era(1998, 'TEX', 'Texas', 'Rangers', '003278', 'c0111f')],
  TOR: [era(1998, 'TOR', 'Toronto', 'Blue Jays', '134a8e', 'e8291c')],
  WSH: [
    era(1998, 'MON', 'Montreal', 'Expos', '003087', 'e4002b'),
    era(2005, 'WSH', 'Washington', 'Nationals', 'ab0003', '14225a'),
  ],
};

export const mlbTeam = (franchiseId: string, season: number): SeasonTeam | null =>
  teamIn(FRANCHISES, franchiseId, season);

/** Retrosheet's team codes that aren't our franchise IDs. */
const FROM_RETROSHEET: Record<string, string> = {
  ANA: 'LAA',
  CHA: 'CWS',
  CHN: 'CHC',
  FLO: 'MIA',
  KCA: 'KC',
  LAN: 'LAD',
  MON: 'WSH',
  NYA: 'NYY',
  NYN: 'NYM',
  OAK: 'ATH',
  SDN: 'SD',
  SFN: 'SF',
  SLN: 'STL',
  TBA: 'TB',
  WAS: 'WSH',
};
export const mlbFromRetrosheet = (code: string) => FROM_RETROSHEET[code] ?? code;
