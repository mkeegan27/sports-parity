import {
  proveBetter,
  type Game,
  type SeasonTeam,
  type WinEdge,
  type WinGraph,
} from '@sports-parity/core';

export type Games = ReadonlyMap<string, Game>;
type Records = WinGraph['records'];

/** "1–13", or "6–7–1" with ties. */
export function recordText(r: Records[number] | undefined): string {
  if (!r) return '';
  return r.ties ? `${r.wins}–${r.losses}–${r.ties}` : `${r.wins}–${r.losses}`;
}

const winRate = (r: Records[number]) => {
  const played = r.wins + r.losses + r.ties;
  return played ? (r.wins + r.ties / 2) / played : 0.5;
};

/**
 * The hardest claim to believe that still has a proof: the pair with the widest gap in record
 * where the worse team can prove it's better. Null before any such pair exists.
 */
export function boldestClaim(graph: WinGraph, games: Games): { from: number; to: number } | null {
  const rates = graph.records.map(winRate);
  const pairs = rates.flatMap((a, from) =>
    rates.map((b, to) => ({ from, to, gap: b - a })).filter((p) => p.gap > 0),
  );
  pairs.sort((a, b) => b.gap - a.gap);
  return pairs.find((p) => proveBetter(graph, games, p.from, p.to)) ?? null;
}

const WENT_TO: Partial<Record<NonNullable<Game['outcome']>, string>> = {
  overtime: ' in overtime',
  shootout: ' in a shootout',
};
/** "24–17", winner's points first, with "in overtime" when it went there. */
export function winScore(edge: WinEdge, games: Games): string {
  const game = games.get(edge.gameId);
  if (!game?.score) return '';
  const { home, away } = game.score;
  const score = `${Math.max(home, away)}–${Math.min(home, away)}`;
  return score + ((game.outcome && WENT_TO[game.outcome]) ?? '');
}

/** Why there's no chain of wins from one team to the other. Nicknames are plural. */
export function whyNoProof(
  graph: WinGraph,
  teams: readonly SeasonTeam[],
  from: number,
  to: number,
  seasonOver: boolean,
): string {
  const yet = seasonOver ? '' : ' yet';
  if (graph.out[from] === 0) return `The ${teams[from]!.nickname} ${seasonOver ? 'didn’t beat anyone' : 'haven’t beaten anyone yet'}.`;
  if (graph.inn[to] === 0) return `Nobody ${seasonOver ? 'beat' : 'has beaten'} the ${teams[to]!.nickname}${yet}.`;
  return `No chain of wins leads from the ${teams[from]!.nickname} to the ${teams[to]!.nickname}${yet}.`;
}

/** The message that goes out with a shared proof; the link follows it. */
export function shareText(
  proof: readonly WinEdge[],
  teams: readonly SeasonTeam[],
  records: Records,
): string {
  const from = proof[0]!.winner;
  const to = proof.at(-1)!.loser;
  const named = (i: number) => `${teams[i]!.nickname} (${recordText(records[i])})`;
  const claim = `The ${named(from)} are better than the ${named(to)}.`;
  if (proof.length === 1) return `${claim} They beat them.`;
  const chain = [from, ...proof.map((e) => e.loser)].map((i) => teams[i]!.nickname);
  return `${claim} Proof: ${chain.join(' beat ')}.`;
}

/** A team's name spinning into place: the names that pass, first to last, and for how long. */
export interface Reel {
  names: string[];
  ms: number;
}

/** A reel that starts on one team, passes `count` others at random and stops on another team. */
export function makeReel(
  teams: readonly SeasonTeam[],
  start: number,
  stop: number,
  count: number,
  ms: number,
  random: () => number = Math.random,
): Reel {
  const others = teams.flatMap((t, i) => (i === start || i === stop ? [] : [t.nickname]));
  const passing: string[] = [];
  for (let i = 0; i < count && others.length > 0; i++) {
    // Never the same name twice in a row, which would read as a stall.
    const choices = others.length > 1 ? others.filter((name) => name !== passing.at(-1)) : others;
    passing.push(choices[Math.floor(random() * choices.length)]!);
  }
  return { names: [teams[start]!.nickname, ...passing, teams[stop]!.nickname], ms };
}

/** Two teams at random with a proof between them, other than the pair on show. */
export function randomClaim(
  graph: WinGraph,
  games: Games,
  current: { from: number; to: number },
  random: () => number = Math.random,
): { from: number; to: number } | null {
  const n = graph.teams.length;
  const pairs = Array.from({ length: n * n }, (_, k) => ({ from: Math.floor(k / n), to: k % n }));
  while (pairs.length > 0) {
    const [pair] = pairs.splice(Math.floor(random() * pairs.length), 1);
    if (pair!.from === current.from && pair!.to === current.to) continue;
    if (proveBetter(graph, games, pair!.from, pair!.to)) return pair!;
  }
  return null;
}
