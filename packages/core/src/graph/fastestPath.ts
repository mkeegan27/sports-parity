import { bit, bits, fullMask, popcount } from './bitset';
import { findHamiltonianCycle } from './hamiltonian';
import { stronglyConnectedComponents } from './scc';

/**
 * "What would close the circle soonest?" (round 4 #3-4, round 11). Played wins are free;
 * each result that still has to go a certain way costs 1. The answer is the earliest period by
 * which some circle can exist, then the fewest results needed by then.
 *
 * The engine asks "can c results close it?" for c = 0, 1, 2 and so on, and picks the results
 * themselves rather than walking teams in ring order. Wherever played wins alone can't work (a
 * group of teams with too few teams that beat them, or a group nobody outside has beaten), a
 * needed result has to land there, so it tries only the results that do. Once c are picked, the
 * ordinary circle search checks the rest. Late in a season, when the few results that matter are
 * nearly forced, this proves the count in milliseconds where a walk in ring order took seconds
 * or gave up. Every week of every NFL season from 1999 to 2026 gets a proven answer; most whole
 * seasons take 0.1 to 0.4 s, and the slowest single week took 2.4 s.
 */

/** A game not yet final: either team may still win it. Team references are node indices. */
export interface PendingGame {
  gameId: string;
  home: number;
  away: number;
  periodIndex: number;
}

/** One result the path needs: `winner` must beat `loser` in `gameId`. */
export interface NeededResult {
  gameId: string;
  winner: number;
  loser: number;
  periodIndex: number;
}

export interface FastestPath {
  /** The earliest period by whose end the circle can exist. */
  periodIndex: number;
  /** The fewest results needed, earliest game first. */
  needed: NeededResult[];
  /** The circle that would form: order[i] beats order[i + 1], and the last beats the first. */
  order: number[];
}

export interface PathSearchOptions {
  /** Picks of results to try per cycle search before giving up (default 200,000). */
  nodeBudget?: number;
}

const DEFAULT_BUDGET = 200_000;

type CycleResult = { kind: 'found'; order: number[] } | { kind: 'none' } | { kind: 'budget' };

/**
 * Match every team to a different team that beat it. `short` is how many must go without; if any,
 * `teams` is a group whose only winners against it, `beatenBy`, are too few to go around.
 */
function matchPredecessors(n: number, inn: Uint32Array) {
  const matched = new Int8Array(32).fill(-1); // winner -> the team it is matched to
  let seen = 0;
  let tried = 0;
  const augment = (v: number): boolean => {
    tried |= bit(v);
    for (const u of bits(inn[v]!)) {
      if (seen & bit(u)) continue;
      seen |= bit(u);
      const owner = matched[u]!;
      if (owner < 0 || augment(owner)) {
        matched[u] = v;
        return true;
      }
    }
    return false;
  };
  let short = 0;
  let teams = 0;
  let beatenBy = 0;
  for (let v = 0; v < n; v++) {
    seen = 0;
    tried = 0;
    if (augment(v)) continue;
    short++;
    if (teams === 0 || popcount(tried >>> 0) < popcount(teams)) {
      teams = tried >>> 0;
      beatenBy = seen >>> 0;
    }
  }
  return { short, teams, beatenBy };
}

/** Links as masks both ways: out[u] holds the teams u beat, inn[v] the teams that beat v. */
interface Links {
  out: Uint32Array;
  inn: Uint32Array;
}

function withIncoming(out: Uint32Array): Links {
  const inn = new Uint32Array(out.length);
  out.forEach((mask, u) => {
    for (const v of bits(mask)) inn[v] = (inn[v]! | bit(u)) >>> 0;
  });
  return { out, inn };
}

/**
 * The shortest list of optional links that a circle must use at least one of, given the usable
 * links so far. Falls back to every optional link when nothing narrows it down.
 */
function mustUseOneOf(
  { out, inn }: Links,
  optional: Uint32Array,
  match: ReturnType<typeof matchPredecessors>,
  components: number[],
): [number, number][] {
  const full = fullMask(out.length);
  let best: [number, number][] | null = null;
  const consider = (from: number, to: number) => {
    const links: [number, number][] = [];
    for (const u of bits(from)) {
      for (const v of bits((optional[u]! & ~out[u]! & to) >>> 0)) links.push([u, v]);
    }
    if (!best || links.length < best.length) best = links;
  };
  if (match.short > 0) consider((full & ~match.beatenBy) >>> 0, match.teams);
  if (components.length > 1) {
    for (const c of components) {
      let into = 0;
      let outOf = 0;
      for (const v of bits(c)) {
        into |= inn[v]!;
        outOf |= out[v]!;
      }
      const rest = (full & ~c) >>> 0;
      if ((into & rest) === 0) consider(rest, c); // nobody outside has beaten this group
      if ((outOf & rest) === 0) consider(c, rest); // this group has beaten nobody outside
    }
  }
  if (!best) consider(full, full);
  return best!;
}

/**
 * A circle through all `n` teams using at most `maxCost` optional links (and any number of
 * fixed ones), or the cheapest such circle when `maxCost` is omitted.
 */
export function minCostCycle(
  n: number,
  fixed: Uint32Array,
  optional: Uint32Array,
  maxCost?: number,
  opts: PathSearchOptions = {},
): CycleResult & { cost?: number } {
  // With every usable link allowed, is there a circle at all?
  const all = withIncoming(fixed.map((mask, u) => (mask | optional[u]!) >>> 0));
  const possible = findHamiltonianCycle(all.out, all.inn);
  if (possible.kind === 'none') return { kind: 'none' };

  let left = opts.nodeBudget ?? DEFAULT_BUDGET;
  let gaveUp = possible.kind === 'unknown';

  /** A circle using exactly `cost` of the optional links on top of the ones in `links`. */
  const search = (links: Links, optional: Uint32Array, cost: number): number[] | null => {
    if (--left < 0) {
      gaveUp = true;
      return null;
    }
    const match = matchPredecessors(n, links.inn);
    if (match.short > cost) return null;
    const components = stronglyConnectedComponents(links.out);
    if (cost === 0) {
      if (components.length > 1) return null;
      const r = findHamiltonianCycle(links.out, links.inn);
      if (r.kind === 'unknown') gaveUp = true;
      return r.kind === 'found' ? r.order : null;
    }
    // Try each link in turn, then rule it out for the rest, so no set is tried twice.
    const open = Uint32Array.from(optional);
    for (const [u, v] of mustUseOneOf(links, optional, match, components)) {
      open[u] = (open[u]! & ~bit(v)) >>> 0;
      // Using u -> v settles who u beats and who beats v, so their other links go.
      const out = links.out.map((mask) => (mask & ~bit(v)) >>> 0);
      const rest = open.map((mask) => (mask & ~bit(v)) >>> 0);
      out[u] = bit(v);
      rest[u] = 0;
      const order = search(withIncoming(out), rest, cost - 1);
      if (order || left < 0) return order;
    }
    return null;
  };

  const start = withIncoming(Uint32Array.from(fixed));
  for (let cost = 0; cost <= (maxCost ?? n); cost++) {
    const order = search(start, optional, cost);
    if (order) return { kind: 'found', order, cost };
    // Without a proof that `cost` isn't enough, a dearer circle might not be the cheapest.
    if (gaveUp) return { kind: 'budget' };
  }
  return { kind: 'none' };
}

/** Played wins as adjacency masks: fixed[u] holds the teams u beat. */
export type FixedWins = Uint32Array;

/** Links that pending games through `periodIndex` could still create, both ways. */
function optionalThrough(n: number, pending: readonly PendingGame[], periodIndex: number) {
  const optional = new Uint32Array(n);
  for (const g of pending) {
    if (g.periodIndex > periodIndex) continue;
    optional[g.home] = (optional[g.home]! | bit(g.away)) >>> 0;
    optional[g.away] = (optional[g.away]! | bit(g.home)) >>> 0;
  }
  return optional;
}

/** The results a circle needs: its links that played wins don't already supply. */
function neededFor(
  order: readonly number[],
  fixed: FixedWins,
  pending: readonly PendingGame[],
  periodIndex: number,
): NeededResult[] {
  const needed: NeededResult[] = [];
  for (let i = 0; i < order.length; i++) {
    const winner = order[i]!;
    const loser = order[(i + 1) % order.length]!;
    if (fixed[winner]! & bit(loser)) continue;
    // The earliest game between the two that's in range supplies the result.
    let game: PendingGame | undefined;
    for (const g of pending) {
      const pair =
        (g.home === winner && g.away === loser) || (g.home === loser && g.away === winner);
      if (pair && g.periodIndex <= periodIndex && (!game || g.periodIndex < game.periodIndex))
        game = g;
    }
    if (game) needed.push({ gameId: game.gameId, winner, loser, periodIndex: game.periodIndex });
  }
  return needed.sort((a, b) => a.periodIndex - b.periodIndex);
}

export type PathSearch =
  | { kind: 'found'; path: FastestPath }
  /** Proven: no circle can close with the games left. */
  | { kind: 'none' }
  /** A search ran out of budget (never seen on NFL data). */
  | { kind: 'budget' };

/**
 * The earliest period a circle can close by, and the fewest results needed. Periods before
 * `fromPeriod` are skipped, for callers that already know they are too early.
 */
export function searchFastestPath(
  n: number,
  fixed: FixedWins,
  pending: readonly PendingGame[],
  opts: PathSearchOptions & { fromPeriod?: number } = {},
): PathSearch {
  const from = opts.fromPeriod ?? -Infinity;
  const periods = [...new Set(pending.map((g) => g.periodIndex))]
    .filter((p) => p >= from)
    .sort((a, b) => a - b);
  for (const periodIndex of periods) {
    const r = minCostCycle(n, fixed, optionalThrough(n, pending, periodIndex), undefined, opts);
    if (r.kind === 'budget') return { kind: 'budget' };
    if (r.kind === 'found') {
      const needed = neededFor(r.order, fixed, pending, periodIndex);
      return { kind: 'found', path: { periodIndex, needed, order: r.order } };
    }
  }
  return { kind: 'none' };
}

/** `searchFastestPath` for callers that treat "impossible" and "gave up" alike: null. */
export function fastestPath(
  n: number,
  fixed: FixedWins,
  pending: readonly PendingGame[],
  opts: PathSearchOptions = {},
): FastestPath | null {
  const r = searchFastestPath(n, fixed, pending, opts);
  return r.kind === 'found' ? r.path : null;
}

export interface Ways {
  /** Every distinct set of results that closes the circle as fast (up to the cap), best first. */
  ways: NeededResult[][];
  /** False if the cap or a search budget cut the list short. */
  complete: boolean;
}

/**
 * All the equally fast ways: distinct sets of `cost` results that each close a circle by
 * `periodIndex`. Lawler's partition: after finding a set {s1..sm}, the rest of the space splits
 * into "forbid s1", "require s1, forbid s2", and so on, so no set is found twice.
 */
export function equallyFastWays(
  n: number,
  fixed: FixedWins,
  pending: readonly PendingGame[],
  best: FastestPath,
  cap = 20,
  opts: PathSearchOptions = {},
): Ways {
  const cost = best.needed.length;
  const optional = optionalThrough(n, pending, best.periodIndex);
  const key = (r: { winner: number; loser: number }) => r.winner * 32 + r.loser;
  type Sub = { forced: number[]; forbidden: number[] };
  const queue: Sub[] = [{ forced: [], forbidden: [] }];
  const ways: NeededResult[][] = [];
  let complete = true;

  while (queue.length > 0) {
    if (ways.length > cap) {
      complete = false;
      break;
    }
    const { forced, forbidden } = queue.shift()!;
    const f = Uint32Array.from(fixed);
    const o = Uint32Array.from(optional);
    for (const k of forced) f[k >> 5] = (f[k >> 5]! | bit(k & 31)) >>> 0;
    for (const k of forbidden) o[k >> 5] = (o[k >> 5]! & ~bit(k & 31)) >>> 0;
    const r = minCostCycle(n, f, o, cost - forced.length, opts);
    if (r.kind === 'budget') {
      complete = false;
      continue;
    }
    if (r.kind === 'none') continue;
    // Needed results against the real played wins, so forced results are listed too.
    const set = neededFor(r.order, fixed, pending, best.periodIndex);
    ways.push(set);
    const free = set.map(key).filter((k) => !forced.includes(k));
    free.forEach((k, i) => {
      queue.push({ forced: [...forced, ...free.slice(0, i)], forbidden: [...forbidden, k] });
    });
  }
  // Best first: the caller's path leads, the rest by earliest needed game.
  const bestKey = best.needed.map(key).sort().join();
  ways.sort((a, b) => {
    const ka = a.map(key).sort().join();
    const kb = b.map(key).sort().join();
    if (ka === bestKey) return -1;
    if (kb === bestKey) return 1;
    return (a[0]?.periodIndex ?? 0) - (b[0]?.periodIndex ?? 0);
  });
  return { ways: ways.slice(0, cap), complete };
}
