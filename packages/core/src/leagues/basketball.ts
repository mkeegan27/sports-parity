import type { LeagueConfig } from './types';

/** Both play almost daily, so the timeline steps through Monday-to-Sunday weeks. */
export const NBA: LeagueConfig = {
  id: 'nba',
  name: 'National Basketball Association',
  timelineUnit: 'week',
  groupLabels: [],
  tiesPossible: false,
  defaultGameTypes: ['regular'],
  maxTeams: 30,
};

export const WNBA: LeagueConfig = {
  id: 'wnba',
  name: "Women's National Basketball Association",
  timelineUnit: 'week',
  groupLabels: [],
  tiesPossible: false,
  defaultGameTypes: ['regular'],
  maxTeams: 16,
};
