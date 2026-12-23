import type { LeagueConfig } from './types';

/** Premier Lacrosse League: 8 teams, a summer season played in weekend clusters. */
export const PLL: LeagueConfig = {
  id: 'pll',
  name: 'Premier Lacrosse League',
  timelineUnit: 'week',
  groupLabels: [],
  tiesPossible: false,
  defaultGameTypes: ['regular'],
  optionalGameTypes: [
    { type: 'postseason', label: 'Playoffs' },
    { type: 'tournament', label: 'Championship Series' },
  ],
  maxTeams: 8,
};

/**
 * Women's Lacrosse League: 4 teams. The winter Championship Series counts here, unlike the PLL's:
 * it was the whole first season and is most of the second.
 */
export const WLL: LeagueConfig = {
  id: 'wll',
  name: "Women's Lacrosse League",
  timelineUnit: 'day',
  groupLabels: [],
  tiesPossible: false,
  defaultGameTypes: ['tournament', 'regular'],
  optionalGameTypes: [{ type: 'postseason', label: 'Summer final' }],
  resultsOnly: true,
  maxTeams: 4,
};
