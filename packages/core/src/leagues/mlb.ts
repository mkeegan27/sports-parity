import type { LeagueConfig } from './types';

export const MLB: LeagueConfig = {
  id: 'mlb',
  name: 'Major League Baseball',
  timelineUnit: 'week',
  groupLabels: [],
  // Until 2016, a few games a season were called level and never finished.
  tiesPossible: true,
  defaultGameTypes: ['regular'],
  resultsOnly: true,
  maxTeams: 30,
};
