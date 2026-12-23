import type { SeasonTeam } from '@sports-parity/core';
import { era, teamIn, type Eras } from '../eras';

/** NHL franchises from 2009-10. The source has no colors, and its names are often just the city. */
const FRANCHISES: Eras = {
  ANA: [era(2010, 'ANA', 'Anaheim', 'Ducks', 'f47a38', 'b9975b')],
  ARI: [
    era(2010, 'PHX', 'Phoenix', 'Coyotes', '8c2633', 'e2d6b5'),
    era(2015, 'ARI', 'Arizona', 'Coyotes', '8c2633', 'e2d6b5'),
  ],
  BOS: [era(2010, 'BOS', 'Boston', 'Bruins', 'fcb514', '111111')],
  BUF: [era(2010, 'BUF', 'Buffalo', 'Sabres', '003087', 'ffb81c')],
  CAR: [era(2010, 'CAR', 'Carolina', 'Hurricanes', 'ce1126', 'a2aaad')],
  CBJ: [era(2010, 'CBJ', 'Columbus', 'Blue Jackets', '002654', 'ce1126')],
  CGY: [era(2010, 'CGY', 'Calgary', 'Flames', 'd2001c', 'faaf19')],
  CHI: [era(2010, 'CHI', 'Chicago', 'Blackhawks', 'cf0a2c', '000000')],
  COL: [era(2010, 'COL', 'Colorado', 'Avalanche', '6f263d', '236192')],
  DAL: [era(2010, 'DAL', 'Dallas', 'Stars', '006847', '8f8f8c')],
  DET: [era(2010, 'DET', 'Detroit', 'Red Wings', 'ce1126', 'ffffff')],
  EDM: [era(2010, 'EDM', 'Edmonton', 'Oilers', '041e42', 'ff4c00')],
  FLA: [era(2010, 'FLA', 'Florida', 'Panthers', 'c8102e', '041e42')],
  LAK: [era(2010, 'LAK', 'Los Angeles', 'Kings', '111111', 'a2aaad')],
  MIN: [era(2010, 'MIN', 'Minnesota', 'Wild', '154734', 'a6192e')],
  MTL: [era(2010, 'MTL', 'Montréal', 'Canadiens', 'af1e2d', '192168')],
  NJD: [era(2010, 'NJD', 'New Jersey', 'Devils', 'ce1126', '000000')],
  NSH: [era(2010, 'NSH', 'Nashville', 'Predators', 'ffb81c', '041e42')],
  NYI: [era(2010, 'NYI', 'New York', 'Islanders', '00539b', 'f47d30')],
  NYR: [era(2010, 'NYR', 'New York', 'Rangers', '0038a8', 'ce1126')],
  OTT: [era(2010, 'OTT', 'Ottawa', 'Senators', 'da1a32', 'b79257')],
  PHI: [era(2010, 'PHI', 'Philadelphia', 'Flyers', 'f74902', '000000')],
  PIT: [era(2010, 'PIT', 'Pittsburgh', 'Penguins', '000000', 'fcb514')],
  SEA: [era(2022, 'SEA', 'Seattle', 'Kraken', '001628', '99d9d9')],
  SJS: [era(2010, 'SJS', 'San Jose', 'Sharks', '006d75', 'ea7200')],
  STL: [era(2010, 'STL', 'St. Louis', 'Blues', '002f87', 'fcb514')],
  TBL: [era(2010, 'TBL', 'Tampa Bay', 'Lightning', '002868', 'ffffff')],
  TOR: [era(2010, 'TOR', 'Toronto', 'Maple Leafs', '00205b', 'ffffff')],
  UTA: [
    era(2025, 'UTA', 'Utah', 'Hockey Club', '71afe5', '090909'),
    era(2026, 'UTA', 'Utah', 'Mammoth', '71afe5', '090909'),
  ],
  VAN: [era(2010, 'VAN', 'Vancouver', 'Canucks', '00205b', '00843d')],
  VGK: [era(2018, 'VGK', 'Vegas', 'Golden Knights', 'b4975a', '333f42')],
  WPG: [
    era(2010, 'ATL', 'Atlanta', 'Thrashers', '041e42', '5c88da'),
    era(2012, 'WPG', 'Winnipeg', 'Jets', '041e42', 'ac162c'),
  ],
  WSH: [era(2010, 'WSH', 'Washington', 'Capitals', 'c8102e', '041e42')],
};

export const nhlTeam = (franchiseId: string, season: number): SeasonTeam | null =>
  teamIn(FRANCHISES, franchiseId, season);
