import type { CoinFlips, Holdout, LeagueHistory, SeasonHistory } from '@sports-parity/core';

export type ClosedSeason = SeasonHistory & { closed: NonNullable<SeasonHistory['closed']> };

const isClosed = (s: SeasonHistory): s is ClosedSeason => s.closed !== null;

/** The middle value; with an even count, the earlier of the middle two, so it's a real step. */
export function median(steps: readonly number[]): number | null {
  const sorted = [...steps].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length / 2) - 1] ?? null;
}

/** The step by which half of the coin-flip seasons had closed. */
export function coinFlipMedian({ seasons, closedBy }: CoinFlips): number | null {
  const i = closedBy.findIndex((n) => n >= seasons / 2);
  return i < 0 ? null : i + 1;
}

export interface AllTimeStats {
  /** Seasons that closed or ran out of games; one still being played has no answer yet. */
  settled: number;
  closed: ClosedSeason[];
  never: SeasonHistory[];
  /** Median step the circle closed at, over the seasons where it did. */
  typical: number | null;
  /** The first and last steps any season closed at, with the seasons that did. */
  earliest: { step: number; seasons: string[] } | null;
  latest: { step: number; seasons: string[] } | null;
  /** Closed seasons that were waiting on a winless or unbeaten team until the closing step. */
  waited: number;
  /** Closed seasons where a second circle closed after the first. */
  twice: ClosedSeason[];
  /** The teams that most often held a circle up, if any did so more than once. */
  usualHoldouts: { nickname: string; seasons: string[] }[];
}

export function allTimeStats(seasons: readonly SeasonHistory[]): AllTimeStats {
  const closed = seasons.filter(isClosed);
  const never = seasons.filter((s) => s.outcome === 'never');
  const steps = closed.map((s) => s.closed.step);
  const at = (step: number) => ({
    step,
    seasons: closed.filter((s) => s.closed.step === step).map((s) => s.season),
  });

  const held = new Map<string, { nickname: string; seasons: string[] }>();
  for (const s of [...closed, ...never].sort((a, b) => a.season.localeCompare(b.season))) {
    for (const { franchiseId, nickname } of s.holdouts) {
      const before = held.get(franchiseId)?.seasons ?? [];
      held.set(franchiseId, { nickname, seasons: [...before, s.season] });
    }
  }
  const most = Math.max(0, ...[...held.values()].map((h) => h.seasons.length));

  return {
    settled: closed.length + never.length,
    closed,
    never,
    typical: median(steps),
    earliest: steps.length ? at(Math.min(...steps)) : null,
    latest: steps.length ? at(Math.max(...steps)) : null,
    waited: closed.filter((s) => s.holdouts.length > 0).length,
    twice: closed.filter((s) => s.again),
    usualHoldouts: most > 1 ? [...held.values()].filter((h) => h.seasons.length === most) : [],
  };
}

/** Share of settled seasons closed by the end of each step, from step 1. */
export function closedShare(stats: AllTimeStats, steps: number): number[] {
  return Array.from(
    { length: steps },
    (_, i) => stats.closed.filter((s) => s.closed.step <= i + 1).length / (stats.settled || 1),
  );
}

/** The closings that were least likely going into their week, where the odds are known. */
export function longestShots(stats: AllTimeStats, count: number): ClosedSeason[] {
  return stats.closed
    .filter((s) => s.closed.chance !== undefined)
    .sort((a, b) => a.closed.chance! - b.closed.chance!)
    .slice(0, count);
}

export type Team = LeagueHistory['teams'][number];

/** Every current team and the seasons whose circle it closed, most first, then by name. */
export function closers(
  stats: AllTimeStats,
  teams: readonly Team[],
): { team: Team; seasons: string[] }[] {
  return teams
    .map((team) => ({
      team,
      seasons: stats.closed
        .filter((s) => s.closed.game?.winnerId === team.franchiseId)
        .map((s) => s.season),
    }))
    .sort(
      (a, b) =>
        b.seasons.length - a.seasons.length || a.team.nickname.localeCompare(b.team.nickname),
    );
}

/** The history with one season's row replaced (or added): the current season, from live results. */
export function withSeason(history: LeagueHistory, row: SeasonHistory | null): LeagueHistory {
  if (!row) return history;
  const built = history.seasons.find((s) => s.season === row.season)?.closed;
  // The odds come with the file, so keep them unless the season has closed since.
  const kept =
    row.closed && built?.chance !== undefined && built.step === row.closed.step
      ? { ...row, closed: { ...row.closed, chance: built.chance } }
      : row;
  const others = history.seasons.filter((s) => s.season !== row.season);
  return {
    ...history,
    seasons: [...others, kept].sort((a, b) => a.season.localeCompare(b.season)),
  };
}

export const listText = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** "week 12" in the NFL; the PLL's are "weekend 5", since its weeks go by dates. */
export const stepText = (leagueId: string, step: number): string =>
  `${stepName(leagueId)} ${step}`;
const STEP_NAMES: Record<string, string> = { pll: 'weekend', wll: 'game day' };
export const stepName = (leagueId: string): string => STEP_NAMES[leagueId] ?? 'week';

/** Word joiners around the dash keep a score or record like "23–20" on one line. */
export const unbroken = (score: string): string => score.replaceAll('–', '\u2060–\u2060');

/** Why a season with nobody winless or unbeaten could never close. */
export const apartText = (groups: number): string =>
  `The schedule split the league into ${groups} groups that never played each other`;

/** "the Jets (0–13)", "the Colts (0–13) and Packers (13–0)". */
export function holdoutsText(holdouts: readonly Holdout[]): string {
  return `the ${listText(holdouts.map((h) => `${h.nickname} (${unbroken(h.record)})`))}`;
}
