import type { LeagueConfig } from './types';

/** Overtime and shootout wins count as wins, as they do in the standings. */
export const NHL: LeagueConfig = {
  id: 'nhl',
  name: 'National Hockey League',
  timelineUnit: 'week',
  groupLabels: [],
  tiesPossible: false,
  defaultGameTypes: ['regular'],
  maxTeams: 32,
};
