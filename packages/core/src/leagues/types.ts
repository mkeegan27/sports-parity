import type { GameType } from '../schema';

/** Static, per-league configuration. Everything league-specific lives here or in adapters. */
export interface LeagueConfig {
  id: string;
  name: string;
  /** How the timeline scrubber steps through a season. */
  timelineUnit: 'week' | 'day';
  /** Labels for SeasonTeam.groups, outermost first. */
  groupLabels: string[];
  /** Whether games can end tied (a tie creates no win edge). */
  tiesPossible: boolean;
  /** Game types counted toward the circle by default. A setting, not a hard-coded rule. */
  defaultGameTypes: GameType[];
  /** Game types viewers can switch on as well (page toggles), with their labels. */
  optionalGameTypes?: { type: GameType; label: string }[];
  /** Set when seasons are only added once played, so there are no live results to look for. */
  resultsOnly?: true;
  /** Whether the site works out the odds of the circle closing (see closingOdds.ts). */
  closingOdds?: boolean;
  /** Upper bound on teams; graph code supports at most 32. */
  maxTeams: number;
}
