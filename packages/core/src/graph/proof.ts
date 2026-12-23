import type { Game } from '../schema';
import { bits, has } from './bitset';
import type { WinEdge, WinGraph } from './winGraph';

/** How many points a game was won by; 0 without a score (a simulated result). */
const marginOf = (game: Pick<Game, 'score'> | undefined) =>
  game?.score ? Math.abs(game.score.home - game.score.away) : 0;

/**
 * "Prove it": the chain of wins that shows `from` is better than `to`. `from` beat the first
 * loser, who beat the next, and so on down to `to`. Null if no chain of wins links them.
 *
 * The chain is the shortest there is. Among equally short ones it's the most lopsided (the
 * largest total winning margin), so the same results always give the same proof.
 */
export function proveBetter(
  graph: Pick<WinGraph, 'out' | 'inn' | 'edges'>,
  games: ReadonlyMap<string, Pick<Game, 'score'>>,
  from: number,
  to: number,
): WinEdge[] | null {
  const { out, inn } = graph;
  if (from === to) return null;

  // The most lopsided win for each pair that met more than once; the first one listed on a tie.
  const bestWin = new Map<number, { edge: WinEdge; margin: number }>();
  const pair = (winner: number, loser: number) => winner * 64 + loser;
  for (const edge of graph.edges) {
    const margin = marginOf(games.get(edge.gameId));
    const seen = bestWin.get(pair(edge.winner, edge.loser));
    if (!seen || margin > seen.margin) bestWin.set(pair(edge.winner, edge.loser), { edge, margin });
  }

  // Work outward from `to`, one win at a time. Each team's chain starts with a win over a team
  // one step closer, so every team one step closer is settled before it's needed.
  const steps = new Int32Array(out.length).fill(-1);
  const total = new Float64Array(out.length);
  const next = new Map<number, WinEdge>();
  steps[to] = 0;
  let frontier = [to];
  while (frontier.length > 0 && steps[from] === -1) {
    const found = new Set<number>();
    for (const loser of frontier) {
      for (const winner of bits(inn[loser]!)) if (steps[winner] === -1) found.add(winner);
    }
    for (const winner of found) {
      let best = -1;
      for (const loser of frontier) {
        if (!has(out[winner]!, loser)) continue;
        const win = bestWin.get(pair(winner, loser))!;
        if (win.margin + total[loser]! <= best) continue;
        best = win.margin + total[loser]!;
        next.set(winner, win.edge);
      }
      total[winner] = best;
    }
    const step = steps[frontier[0]!]! + 1;
    for (const winner of found) steps[winner] = step;
    frontier = [...found].sort((a, b) => a - b);
  }
  if (steps[from] === -1) return null;

  const chain: WinEdge[] = [];
  for (let at = from; at !== to; at = chain.at(-1)!.loser) chain.push(next.get(at)!);
  return chain;
}
