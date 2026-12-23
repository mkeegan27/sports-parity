import { bit } from './bitset';
import { findHamiltonianCycle } from './hamiltonian';
import { stronglyConnectedComponents } from './scc';

export interface HasCircleOptions {
  /** Shuffles the teams between tries. */
  random: () => number;
  /** A search that runs this long is restarted with the teams shuffled, which usually settles it. */
  budget?: number;
  tries?: number;
}

/**
 * Whether these wins ([winner, loser] pairs) hold a circle of all `n` teams, or null if every try
 * ran out of budget. For simulations, which ask thousands of times and don't need the circle.
 */
export function hasCircle(
  n: number,
  wins: readonly (readonly [number, number])[],
  { random, budget = 50_000, tries = 10 }: HasCircleOptions,
): boolean | null {
  const name = Array.from({ length: n }, (_, i) => i);
  for (let attempt = 0; attempt < tries; attempt++) {
    const out = new Uint32Array(n);
    const inn = new Uint32Array(n);
    for (const [winner, loser] of wins) {
      out[name[winner]!]! |= bit(name[loser]!);
      inn[name[loser]!]! |= bit(name[winner]!);
    }
    if (stronglyConnectedComponents(out).length > 1) return false;
    const found = findHamiltonianCycle(out, inn, { budget });
    if (found.kind !== 'unknown') return found.kind === 'found';
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [name[i], name[j]] = [name[j]!, name[i]!];
    }
  }
  return null;
}
