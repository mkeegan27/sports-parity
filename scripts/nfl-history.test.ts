/**
 * Regression test over real NFL history. Needs generated data (`pnpm data:nfl --from 1999`);
 * skipped when it's missing. CI generates it before running tests.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  analyzeSeason,
  closingGame,
  gamesAwayByPeriod,
  isValidCircle,
  NFL,
  parseSeasonData,
  seasonHistory,
} from '@sports-parity/core';
import { describe, expect, it } from 'vitest';

const dataDir = resolve(dirname(fileURLToPath(import.meta.url)), '../apps/web/public/data/nfl');
const load = (season: number) =>
  parseSeasonData(JSON.parse(readFileSync(join(dataDir, `${season}.json`), 'utf8')));
const analyses = new Map<number, ReturnType<typeof analyzeSeason>>();
const analyze = (season: number) => {
  if (!analyses.has(season))
    analyses.set(season, analyzeSeason(load(season), { gameTypes: NFL.defaultGameTypes }));
  return analyses.get(season)!;
};

/** Week the regular-season circle first closed (null = never). Cross-checked by the spike. */
const CLOSED_WEEK: Record<number, number | null> = {
  1999: 10,
  2000: 13,
  2001: 17,
  2002: 9,
  2003: 11,
  2004: 15,
  2005: 15,
  2006: 11,
  2007: null,
  2008: null,
  2009: 16,
  2010: 10,
  2011: 15,
  2012: 10,
  2013: 12,
  2014: 12,
  2015: 16,
  2016: 16,
  2017: null,
  2018: 9,
  2019: 13,
  2020: 15,
  2021: 13,
  2022: 10,
  2023: 8,
  2024: 11,
  2025: 8,
};

/**
 * The game that closed it. Checked against every order the games sharing the deciding kickoff could
 * have finished in: only 1999 (or 1999_10_SF_NO) and 2011 (or 2011_15_GB_KC) depend on that order.
 */
const CLOSING_GAME: Record<number, string> = {
  1999: '1999_10_CLE_PIT',
  2000: '2000_13_KC_SD',
  2001: '2001_17_DAL_DET',
  2002: '2002_09_NYJ_SD',
  2003: '2003_11_KC_CIN',
  2004: '2004_15_NE_MIA',
  2005: '2005_15_SD_IND',
  2006: '2006_11_IND_DAL',
  2009: '2009_16_NYJ_IND',
  2010: '2010_10_DET_BUF',
  2011: '2011_15_TEN_IND',
  2012: '2012_10_HOU_CHI',
  2013: '2013_12_DEN_NE',
  2014: '2014_12_KC_OAK',
  2015: '2015_16_CAR_ATL',
  2016: '2016_16_SD_CLE',
  2018: '2018_09_LA_NO',
  2019: '2019_13_NYJ_CIN',
  2020: '2020_15_NYJ_LA',
  2021: '2021_13_MIN_DET',
  2022: '2022_10_WAS_PHI',
  2023: '2023_08_HOU_CAR',
  2024: '2024_11_KC_BUF',
  2025: '2025_08_NYJ_CIN',
};

describe.skipIf(!existsSync(join(dataDir, '1999.json')))(
  'NFL history (1999–2025)',
  { timeout: 30_000 },
  () => {
    for (const [season, week] of Object.entries(CLOSED_WEEK)) {
      it(`${season}: circle ${week ? `closes in week ${week}` : 'never closes'}`, () => {
        const analysis = analyze(Number(season));
        expect(analysis.closedAt?.periodIndex ?? null).toBe(week);
        for (const p of analysis.periods) {
          expect(p.exact).toBe(true);
          expect(new Set(p.order).size).toBe(p.order.length);
          if (p.status === 'circle') expect(isValidCircle(p.graph, p.order)).toBe(true);
        }
        // Once closed, the canonical circle stays frozen for the rest of the season.
        const circles = analysis.periods
          .filter((p) => p.status === 'circle')
          .map((p) => p.order.join());
        expect(new Set(circles).size).toBeLessThanOrEqual(1);
      });
    }

    it('games away is proven for every week and reaches 0 exactly when the circle closes', () => {
      for (const [season, week] of Object.entries(CLOSED_WEEK)) {
        const indexes = analyze(Number(season)).periods.map((p) => p.periodIndex);
        const away = [...gamesAwayByPeriod(load(Number(season)), NFL.defaultGameTypes, indexes)];
        expect(away, season).toHaveLength(indexes.length);
        expect(away, season).not.toContain('unknown');
        expect(indexes[away.indexOf(0)] ?? null, season).toBe(week);
        // Impossible is only ever said of a season that never closed.
        if (week !== null) expect(away, season).not.toContain('impossible');
        else expect(away.at(-1), season).toBe('impossible');
      }
    });

    it('counts 2025 down to the close', () => {
      const indexes = analyze(2025).periods.map((p) => p.periodIndex);
      const away = [...gamesAwayByPeriod(load(2025), NFL.defaultGameTypes, indexes)];
      expect(away.slice(0, 8)).toEqual([20, 18, 16, 8, 3, 3, 1, 0]);
    });

    it.each(Object.entries(CLOSING_GAME))('%s: closed by %s', (season, gameId) => {
      const { periods, closedAt } = analyze(Number(season));
      const p = periods.find((x) => x.periodIndex === closedAt?.periodIndex)!;
      const games = new Map(load(Number(season)).games.map((g) => [g.id, g]));
      expect(closingGame(p.graph, p.order, games)?.gameId).toBe(gameId);
    });

    it('a second circle formed only in 2018 and 2023', () => {
      const twice = Object.keys(CLOSED_WEEK).filter(
        (season) => seasonHistory(load(Number(season)), NFL.defaultGameTypes)?.again,
      );
      expect(twice).toEqual(['2018', '2023']);
    });

    it('every season without an unbeaten or winless team formed a circle', () => {
      for (const season of Object.keys(CLOSED_WEEK).map(Number)) {
        const last = analyze(season).periods.at(-1)!;
        const blocked = last.blockers.unbeaten.length + last.blockers.winless.length > 0;
        expect(last.status === 'circle').toBe(!blocked);
      }
    });
  },
);
