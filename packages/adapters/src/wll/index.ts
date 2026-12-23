import type { SeasonData, SeasonTeam } from '@sports-parity/core';
import { buildCuratedSeason, type CuratedGame } from '../curated';
import { era, teamIn, type Eras } from '../eras';

/** The league's four founding teams. Colors are our own picks: we found no official values. */
const FRANCHISES: Eras = {
  BOS: [era(2025, 'BOS', 'Boston', 'Guard', '14305c', '9cc3e6')],
  CAL: [era(2025, 'CAL', 'California', 'Palms', '00857c', 'ffb199')],
  MD: [era(2025, 'MD', 'Maryland', 'Charm', '7a2682', 'f2c14e')],
  NY: [era(2025, 'NY', 'New York', 'Charging', 'e4572e', '1d1d1f')],
};
const wllTeam = (franchiseId: string, season: number): SeasonTeam | null =>
  teamIn(FRANCHISES, franchiseId, season);

/**
 * Women's Lacrosse League seasons, all from the curated file in the repo (`data/wll`). There are
 * few enough games that the timeline steps through them by day.
 */
export const buildWllSeason = (
  rows: readonly CuratedGame[],
  season: number,
  generatedAt: string,
): SeasonData =>
  buildCuratedSeason(
    { id: 'wll', name: "Women's Lacrosse League", team: wllTeam, step: 'day' },
    rows,
    season,
    generatedAt,
  );
