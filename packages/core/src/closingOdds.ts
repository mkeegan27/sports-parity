import { hasCircle } from './graph/hasCircle';
import { seeded } from './random';
import type { Game, GameType, SeasonData } from './schema';

/**
 * How strong each team is, by franchise: an Elo rating, where 1500 is average and a 100-point
 * edge wins about 64% of the time. Built only from scores, so it needs no outside source.
 */
export type Ratings = Readonly<Record<string, number>>;

const AVERAGE = 1500;
/** What playing at home is worth, in rating points. */
const HOME_EDGE = 48;
/** How far one result moves a rating; wins by more move it further. */
const STEP = 20;
/** How much of a team's distance from average lasts into the next season. */
const CARRY = 2 / 3;

const byKickoff = (a: Game, b: Game) =>
  Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt) || (a.id < b.id ? -1 : 1);

/** The home team's chance of winning. */
export function homeWinChance(ratings: Ratings, game: Game): number {
  const edge =
    (ratings[game.home] ?? AVERAGE) -
    (ratings[game.away] ?? AVERAGE) +
    (game.neutralSite ? 0 : HOME_EDGE);
  return 1 / (1 + 10 ** (-edge / 400));
}

/** Ratings after these games' finals. */
export function rate(ratings: Ratings, games: readonly Game[]): Ratings {
  const next: Record<string, number> = { ...ratings };
  for (const g of [...games].sort(byKickoff)) {
    if (g.status !== 'final' || !g.score) continue;
    const margin = g.score.home - g.score.away;
    const result = margin > 0 ? 1 : margin < 0 ? 0 : 0.5;
    const change = STEP * Math.log(Math.abs(margin) + 1) * (result - homeWinChance(next, g));
    next[g.home] = (next[g.home] ?? AVERAGE) + change;
    next[g.away] = (next[g.away] ?? AVERAGE) - change;
  }
  return next;
}

/** Ratings to start a season with, from those at the end of the one before. */
export function newSeason(ratings: Ratings): Ratings {
  return Object.fromEntries(
    Object.entries(ratings).map(([team, r]) => [team, AVERAGE + CARRY * (r - AVERAGE)]),
  );
}

/** The chance the circle closes in each period still to be finished. */
export interface ClosingOdds {
  /** Soonest first. The first is the period being played, or the next one. */
  periods: { periodIndex: number; label: string; chance: number }[];
  /** The game likeliest to close the circle in the first of them, if any could. */
  closer: string | null;
}

export interface ClosingOddsOptions {
  gameTypes: readonly GameType[];
  /** Ratings the season started with. */
  start: Ratings;
  /** Ignore results after this period, to see the odds as they stood then. */
  through?: number;
  /** Only the first period's odds, which is much quicker. */
  nextOnly?: boolean;
  runs?: number;
}

/**
 * Plays out the games left many times, with each winner drawn by the teams' ratings, and counts
 * when the circle closes. The draws are seeded, so the same results always give the same odds.
 */
export function closingOdds(
  season: SeasonData,
  { gameTypes, start, through = Infinity, nextOnly = false, runs = 1000 }: ClosingOddsOptions,
): ClosingOdds {
  const types = new Set(gameTypes);
  const counted = season.games.filter((g) => types.has(g.gameType) && g.status !== 'cancelled');
  const isPlayed = (g: Game) => g.status === 'final' && g.period.index <= through;
  const played = counted.filter(isPlayed);
  const left = counted.filter((g) => !isPlayed(g));
  const labels = new Map(left.map((g) => [g.period.index, g.period.label]));
  const indexes = [...labels.keys()].sort((a, b) => a - b).slice(0, nextOnly ? 1 : undefined);
  const pending = left
    .filter((g) => indexes.includes(g.period.index))
    // Period first: a postponed game still belongs to the week it's listed under.
    .sort((a, b) => a.period.index - b.period.index || byKickoff(a, b));

  const ratings = rate(start, played);
  const team = new Map(season.teams.map((t, i) => [t.franchiseId, i]));
  const n = season.teams.length;
  const win = (g: Game, homeWon: boolean): [number, number] => {
    const [home, away] = [team.get(g.home)!, team.get(g.away)!];
    return homeWon ? [home, away] : [away, home];
  };
  const base = played
    .filter((g) => g.score && g.score.home !== g.score.away)
    .map((g) => win(g, g.score!.home > g.score!.away));
  const homeChance = pending.map((g) => homeWinChance(ratings, g));

  const random = seeded(1);
  const closes = (wins: [number, number][]) =>
    hasCircle(n, wins, { random, budget: 5_000, tries: 6 }) === true;
  const closedIn = new Map<number, number>();
  const closers = new Map<string, number>();
  for (let run = 0; run < runs; run++) {
    const wins = pending.map((g, i) => win(g, random() < homeChance[i]!));
    if (!closes([...base, ...wins])) continue;
    // Wins only add up, so the game that closes the circle can be found by halving.
    let low = 0;
    let high = pending.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (closes([...base, ...wins.slice(0, middle + 1)])) high = middle;
      else low = middle + 1;
    }
    const game = pending[low]!;
    const { index } = game.period;
    closedIn.set(index, (closedIn.get(index) ?? 0) + 1);
    if (index === indexes[0]) closers.set(game.id, (closers.get(game.id) ?? 0) + 1);
  }

  const closer = [...closers].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return {
    periods: indexes.map((periodIndex) => ({
      periodIndex,
      label: labels.get(periodIndex)!,
      chance: (closedIn.get(periodIndex) ?? 0) / runs,
    })),
    closer,
  };
}

/**
 * A league's odds file, `/data/<league>/odds.json`: what a season's page needs beyond the season.
 */
export interface LeagueOdds {
  /** Chance the circle closed in each period, going into it: season, then period index. */
  chances: Record<string, Record<string, number>>;
  /** Ratings the newest season started with, to work out its odds from the latest results. */
  start: { season: string; ratings: Ratings };
}
