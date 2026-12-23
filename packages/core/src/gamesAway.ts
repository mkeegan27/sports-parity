import { findHamiltonianCycle } from './graph/hamiltonian';
import { searchFastestPath, type PendingGame } from './graph/fastestPath';
import { buildWinGraph } from './graph/winGraph';
import type { GameType, SeasonData } from './schema';

/**
 * How far the league was from a circle at the end of a period: the fewest results still needed
 * for the earliest close possible from there. 0 once a circle exists, 'impossible' when the games
 * left can't make one, 'unknown' if the search gave up (never seen on NFL, NBA or WNBA data).
 */
export type GamesAway = number | 'impossible' | 'unknown';

/**
 * Played wins and open games in the shape the path search takes, as they stood at the end of
 * `throughPeriod` (or now, if omitted): games after it count as open even if since played. Games
 * in progress count as open too: until the final, either team can win.
 */
export function pathInputs(
  season: SeasonData,
  gameTypes: readonly GameType[],
  throughPeriod?: number,
) {
  const teams = season.teams.map((t) => t.franchiseId);
  const index = new Map(teams.map((t, i) => [t, i]));
  const types = new Set(gameTypes);
  const graph = buildWinGraph(teams, season.games, {
    gameTypes,
    ...(throughPeriod === undefined ? {} : { throughPeriod }),
  });
  const pending: PendingGame[] = [];
  for (const g of season.games) {
    if (!types.has(g.gameType) || g.status === 'cancelled') continue;
    const later = throughPeriod !== undefined && g.period.index > throughPeriod;
    if (g.status === 'final' && !later) continue;
    const home = index.get(g.home);
    const away = index.get(g.away);
    if (home === undefined || away === undefined) continue;
    pending.push({ gameId: g.id, home, away, periodIndex: g.period.index });
  }
  return { n: teams.length, fixed: graph.out, inn: graph.inn, pending };
}

/**
 * Games away at the end of each period, in order, one at a time so a caller can show each as it
 * is worked out. `periodIndexes` must be ascending (`analyzeSeason`'s periods are). The count can
 * rise from one period to the next: a week that rules out the earliest close moves the target.
 */
export function* gamesAwayByPeriod(
  season: SeasonData,
  gameTypes: readonly GameType[],
  periodIndexes: readonly number[],
): Generator<GamesAway> {
  let closed = false;
  // Results only ever rule closes out, so no later period can expect an earlier close.
  let fromPeriod = -Infinity;
  for (const periodIndex of periodIndexes) {
    if (closed) {
      yield 0;
      continue;
    }
    const { n, fixed, inn, pending } = pathInputs(season, gameTypes, periodIndex);
    if (findHamiltonianCycle(fixed, inn).kind === 'found') {
      closed = true;
      yield 0;
      continue;
    }
    const r = searchFastestPath(n, fixed, pending, { fromPeriod });
    if (r.kind === 'found') {
      fromPeriod = r.path.periodIndex;
      yield r.path.needed.length;
    } else yield r.kind === 'none' ? 'impossible' : 'unknown';
  }
}
