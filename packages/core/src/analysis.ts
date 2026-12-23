import { bits } from './graph/bitset';
import {
  findHamiltonianCycle,
  findHamiltonianPath,
  findLongestPath,
  type SearchOptions,
} from './graph/hamiltonian';
import { stronglyConnectedComponents } from './graph/scc';
import { buildWinGraph, type WinEdge, type WinGraph, type WinGraphOptions } from './graph/winGraph';
import type { Game, GameType, SeasonData } from './schema';

/** Where the league stands at one point in the season. Team references are node indices. */
export interface Snapshot {
  /** 'circle': every team in one loop. 'chain': every team in one line, ends not joined yet.
   *  'partial': the longest line found doesn't cover every team. */
  status: 'circle' | 'chain' | 'partial';
  /** Ring order: order[i] beat order[i + 1]. For a circle, the last team also beat the first. */
  order: number[];
  /** False if a search hit its budget, so `order` may not be optimal (never seen on NFL data). */
  exact: boolean;
  /** Teams nobody has beaten yet (no incoming edge) and teams that haven't beaten anyone. */
  blockers: { unbeaten: number[]; winless: number[] };
  /** Strongly connected components as team bitmasks. One component is necessary for a circle. */
  components: number[];
  graph: WinGraph;
}

/** The cheap parts of a snapshot: blockers and components. */
export function summarizeGraph(
  graph: WinGraph,
): Pick<Snapshot, 'blockers' | 'components' | 'graph'> {
  const { out, inn } = graph;
  const blockers = { unbeaten: [] as number[], winless: [] as number[] };
  for (let v = 0; v < out.length; v++) {
    if (inn[v] === 0) blockers.unbeaten.push(v);
    if (out[v] === 0) blockers.winless.push(v);
  }
  return { blockers, components: stronglyConnectedComponents(out), graph };
}

export function analyzeGraph(graph: WinGraph, search: SearchOptions = {}): Snapshot {
  const { out, inn } = graph;
  const base = summarizeGraph(graph);

  const cycle = findHamiltonianCycle(out, inn, search);
  if (cycle.kind === 'found') return { ...base, status: 'circle', order: cycle.order, exact: true };
  const path = findHamiltonianPath(out, inn, search);
  if (path.kind === 'found') {
    return { ...base, status: 'chain', order: path.order, exact: cycle.kind === 'none' };
  }
  const longest = findLongestPath(out, search);
  return {
    ...base,
    status: 'partial',
    order: longest.order,
    exact: longest.exact && cycle.kind === 'none' && path.kind === 'none',
  };
}

/** True if `order` is a valid circle (every team once, each beat the next, last beat first). */
export function isValidCircle(graph: WinGraph, order: readonly number[]): boolean {
  const n = graph.out.length;
  if (order.length !== n || new Set(order).size !== n) return false;
  return order.every((u, i) => ((graph.out[u]! >>> order[(i + 1) % n]!) & 1) === 1);
}

export interface PeriodSnapshot extends Snapshot {
  periodIndex: number;
  periodLabel: string;
}

export interface SeasonAnalysis {
  teams: readonly string[];
  periods: PeriodSnapshot[];
  /** First period in which a circle existed, if any. */
  closedAt: { periodIndex: number; periodLabel: string } | null;
  /**
   * The ring the season ends on (the circle once it closes, else the last period's order).
   * Views lay every period out against it, so a whole season shares one frame.
   */
  reference: number[];
}

export interface SeasonAnalysisOptions extends Omit<WinGraphOptions, 'throughPeriod'> {
  search?: SearchOptions;
  /** Hint each period's search with the previous period's order (default true). */
  stableOrders?: boolean;
}

/**
 * Snapshot every period that has at least one completed counted game. Once a circle forms,
 * it is frozen as the canonical circle for later periods (wins never disappear mid-season),
 * so the hero visual stays stable. If later data invalidates it, a fresh circle is searched.
 * A week's results often allow several circles; the one kept is the first to exist in kickoff
 * order, so `closingGame` on it names the game that really closed the season's circle.
 *
 * Orders are kept stable so week-to-week animation moves as few teams as possible: each
 * period's search is hinted with the previous period's order, so the circle closes looking
 * like the chain before it. Hints only choose among equally valid answers; status, length and
 * proofs are unaffected. For hindsight, `reference` (the ring the season ends on) lets views lay
 * every period out in the same frame.
 *
 * Measured on every NFL season 1999-2026, against unhinted searches: teams making long moves
 * (over 3.5 slots) per week before the circle fell from 21 to 13.5, and on the closing week
 * from 21 to 13 (with the view's reference frame). Re-searching earlier weeks toward the final
 * ring as well (forward, backward, or the steadiest sequence of candidates by dynamic
 * programming) gained at most one more team per week at up to three times the cost: early
 * graphs are too sparse to resemble the final circle.
 */
export function analyzeSeason(season: SeasonData, opts: SeasonAnalysisOptions): SeasonAnalysis {
  const teams = season.teams.map((t) => t.franchiseId);
  const types = new Set<GameType>(opts.gameTypes);
  const periodLabels = new Map<number, string>();
  for (const g of season.games) {
    const counted = g.status === 'final' || opts.overrides?.has(g.id);
    if (types.has(g.gameType) && counted) periodLabels.set(g.period.index, g.period.label);
  }
  const periodIndexes = [...periodLabels.keys()].sort((a, b) => a - b);

  const periods: PeriodSnapshot[] = [];
  let canonical: number[] | null = null;
  let closedAt: SeasonAnalysis['closedAt'] = null;
  let previous: number[] | undefined;
  for (const periodIndex of periodIndexes) {
    const graph = buildWinGraph(teams, season.games, { ...opts, throughPeriod: periodIndex });
    const periodLabel = periodLabels.get(periodIndex)!;
    let snapshot: Snapshot;
    if (canonical && isValidCircle(graph, canonical)) {
      snapshot = { ...summarizeGraph(graph), status: 'circle', order: canonical, exact: true };
    } else {
      const hint = opts.stableOrders === false ? undefined : previous;
      const search = { ...opts.search, hint };
      snapshot = analyzeGraph(graph, search);
      if (snapshot.status === 'circle') {
        snapshot.order = earliestCircle(season, graph, snapshot.order, search, opts);
      }
    }
    if (snapshot.status === 'circle') {
      canonical = snapshot.order;
      closedAt ??= { periodIndex, periodLabel };
    }
    previous = snapshot.order;
    periods.push({ ...snapshot, periodIndex, periodLabel });
  }

  return { teams, periods, closedAt, reference: periods.at(-1)?.order ?? [] };
}

/**
 * The first circle to exist when the graph's games are replayed in kickoff order. `order` is any
 * circle in the graph. Each pass looks for a circle in the games before the current one closed;
 * when there is none, the current one came first.
 */
function earliestCircle(
  season: SeasonData,
  graph: WinGraph,
  order: number[],
  search: SearchOptions,
  opts: WinGraphOptions,
): number[] {
  const games = new Map(season.games.map((g) => [g.id, g]));
  const counted = graph.edges.map((e) => games.get(e.gameId)!);
  for (;;) {
    const closing = closingGame(graph, order, games);
    if (!closing) return order;
    const before = counted.filter((g) => comparePlayed(games, g.id, closing.gameId) < 0);
    const { out, inn } = buildWinGraph(graph.teams, before, opts);
    const earlier = findHamiltonianCycle(out, inn, search);
    if (earlier.kind !== 'found') return order;
    order = earlier.order;
  }
}

type Kickoffs = ReadonlyMap<string, Pick<Game, 'scheduledAt'>>;

/**
 * Order two games by kickoff, then id (the data has no final whistle times). Kickoffs compare as
 * instants: nflverse writes them with Eastern offsets, live updates in UTC.
 */
function comparePlayed(games: Kickoffs, a: string, b: string): number {
  const at = (id: string) => Date.parse(games.get(id)?.scheduledAt ?? '') || 0;
  return at(a) - at(b) || (a < b ? -1 : a > b ? 1 : 0);
}

/**
 * The game that closed a circle: among the circle's links, the one whose first supporting win
 * came last, so the circle first existed once it was played. Kickoff ties break by game id.
 */
export function closingGame(
  graph: Pick<WinGraph, 'edges'>,
  order: readonly number[],
  games: Kickoffs,
): WinEdge | null {
  const n = order.length;
  if (n < 2) return null;
  const linkOf = new Map<number, number>(); // winner * 64 + loser -> link index
  for (let i = 0; i < n; i++) linkOf.set(order[i]! * 64 + order[(i + 1) % n]!, i);
  const compare = (a: WinEdge, b: WinEdge) => comparePlayed(games, a.gameId, b.gameId);
  const first: (WinEdge | undefined)[] = new Array(n);
  for (const e of graph.edges) {
    const i = linkOf.get(e.winner * 64 + e.loser);
    if (i === undefined) continue;
    const seen = first[i];
    if (!seen || compare(e, seen) < 0) first[i] = e;
  }
  let closing: WinEdge | null = null;
  for (const e of first) {
    if (!e) return null; // not a circle in this graph
    if (!closing || compare(e, closing) > 0) closing = e;
  }
  return closing;
}

/** Teams (by index) in the component, for display. */
export const componentMembers = bits;
