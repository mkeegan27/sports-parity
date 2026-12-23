import type { SeasonData } from '@sports-parity/core';
import { buildCuratedSeason, type CuratedGame } from '../curated';
import { pllTeam } from './teams';

/**
 * The PLL's first three seasons (2019-2021), which ESPN doesn't carry. They're complete, so the
 * results live in a curated file in the repo (`data/pll/2019-2021.csv`, transcribed from the
 * Wikipedia season pages and checked against each season's published standings) rather than
 * being fetched. Game types are stated per row, from Wikipedia's own round labels: numbered weeks
 * are the regular season, playoff rounds postseason; 2020 was played entirely as the bubble
 * Championship Series (`tournament`). Exhibitions (the 2019 Draft Pick Game, All-Star games) are
 * left out.
 */
export const buildPllEarlySeason = (
  rows: readonly CuratedGame[],
  season: number,
  generatedAt: string,
): SeasonData =>
  buildCuratedSeason(
    { id: 'pll', name: 'Premier Lacrosse League', team: pllTeam, step: 'weekend' },
    rows,
    season,
    generatedAt,
  );
