import {
  equallyFastWays,
  gamesAwayByPeriod,
  pathInputs,
  searchFastestPath,
  type GamesAway,
  type GameType,
  type NeededResult,
  type PathSearch,
  type SeasonData,
} from '@sports-parity/core';

/** The fastest path from here, for one season's data. */
export interface PathRequest {
  kind: 'path';
  id: number;
  season: SeasonData;
  gameTypes: GameType[];
}

/** Games away at the end of each of these periods. */
export interface AwayRequest {
  kind: 'away';
  season: SeasonData;
  gameTypes: GameType[];
  periodIndexes: number[];
}

/** One period's answer; `index` is its place in the request's `periodIndexes`. */
export interface AwayReply {
  index: number;
  away: GamesAway;
}

export type PathReply =
  | { id: number; kind: 'best'; search: PathSearch; ms: number }
  | { id: number; kind: 'ways'; ways: NeededResult[][]; complete: boolean; ms: number };

/** Most results the banner lists other ways for; beyond this it just gives the count. */
export const WAYS_UP_TO = 3;

/** Run the search, reporting the best path first and the other ways after. */
export function answer(req: PathRequest, post: (reply: PathReply) => void): void {
  const { n, fixed, pending } = pathInputs(req.season, req.gameTypes);
  const t0 = performance.now();
  const search = searchFastestPath(n, fixed, pending);
  const t1 = performance.now();
  post({ id: req.id, kind: 'best', search, ms: t1 - t0 });
  if (search.kind !== 'found') return;
  const { path } = search;
  if (path.needed.length === 0 || path.needed.length > WAYS_UP_TO) return;
  const { ways, complete } = equallyFastWays(n, fixed, pending, path);
  post({ id: req.id, kind: 'ways', ways, complete, ms: performance.now() - t1 });
}

/** Work out games away period by period, reporting each as it's known. */
export function answerAway(req: AwayRequest, post: (reply: AwayReply) => void): void {
  let index = 0;
  for (const away of gamesAwayByPeriod(req.season, req.gameTypes, req.periodIndexes)) {
    post({ index: index++, away });
  }
}
