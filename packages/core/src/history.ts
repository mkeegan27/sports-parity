import { analyzeSeason, closingGame } from './analysis';
import { findHamiltonianCycle } from './graph/hamiltonian';
import { buildWinGraph } from './graph/winGraph';
import type { GameType, SeasonData, SeasonTeam } from './schema';

/** A team with no loss or no win yet: while there is one, no circle can close. */
export interface Holdout {
  franchiseId: string;
  nickname: string;
  why: 'unbeaten' | 'winless';
  /** The team's record at that point, e.g. "16–0". */
  record: string;
}

/**
 * A point in a season. `step` is its place among the periods that count, from 1 (an NFL week's
 * own number; the PLL's nth weekend), so seasons can be compared.
 */
export interface SeasonStep {
  step: number;
  label: string;
}

/** What one season's circle did. */
export interface SeasonHistory {
  season: string;
  /** 'open': not closed, with games left. */
  outcome: 'closed' | 'never' | 'open';
  closed:
    | (SeasonStep & {
        game: { winner: string; winnerId: string; loser: string; score: [number, number] } | null;
        /** The chance of closing in this period, going into it, where the league has odds. */
        chance?: number;
      })
    | null;
  /**
   * Closed: the holdouts left going into the closing period, whose streaks ended in it.
   * Otherwise: the holdouts left now.
   */
  holdouts: Holdout[];
  /**
   * How many groups of teams the schedule kept apart, if it did: no team in one plays any in
   * another, so no circle is possible.
   */
  groups?: number;
  /** Where a second circle closed, counting only games that kicked off after the closing one. */
  again: SeasonStep | null;
}

/** The number of separate groups the teams fall into when linked by the games between them. */
function separateGroups(teams: SeasonData['teams'], games: SeasonData['games']): number {
  const leader = new Map(teams.map((t) => [t.franchiseId, t.franchiseId]));
  const find = (t: string): string => {
    const up = leader.get(t)!;
    return up === t ? t : find(up);
  };
  for (const g of games) leader.set(find(g.home), find(g.away));
  return teams.filter((t) => find(t.franchiseId) === t.franchiseId).length;
}

/** One season's history, or null if none of its games count (the PLL's 2020). */
export function seasonHistory(
  season: SeasonData,
  gameTypes: readonly GameType[],
): SeasonHistory | null {
  const { teams, games } = season;
  const analysis = analyzeSeason(season, { gameTypes });
  const { periods } = analysis;
  const types = new Set(gameTypes);
  const counted = games.filter((g) => types.has(g.gameType) && g.status !== 'cancelled');
  if (counted.length === 0) return null;

  const holdoutsAt = (i: number): Holdout[] => {
    const p = periods[i];
    if (!p) return [];
    const list = (indexes: number[], why: Holdout['why']) =>
      indexes.flatMap((t) => {
        const r = p.graph.records[t]!;
        if (r.wins + r.losses + r.ties === 0) return [];
        const { franchiseId, nickname } = teams[t]!;
        const record = [r.wins, r.losses, ...(r.ties ? [r.ties] : [])].join('–');
        return [{ franchiseId, nickname, why, record }];
      });
    return [...list(p.blockers.winless, 'winless'), ...list(p.blockers.unbeaten, 'unbeaten')];
  };

  const at = periods.findIndex((p) => p.periodIndex === analysis.closedAt?.periodIndex);
  const closing = periods[at];
  if (!closing) {
    const left = counted.some((g) => g.status !== 'final');
    const groups = separateGroups(teams, counted);
    return {
      season: season.season,
      outcome: left ? 'open' : 'never',
      closed: null,
      holdouts: holdoutsAt(periods.length - 1),
      ...(groups > 1 ? { groups } : {}),
      again: null,
    };
  }

  const byId = new Map(games.map((g) => [g.id, g]));
  const edge = closingGame(closing.graph, closing.order, byId);
  const game = edge && byId.get(edge.gameId);
  const { home, away } = game?.score ?? { home: 0, away: 0 };

  let again: SeasonStep | null = null;
  if (game) {
    const from = Date.parse(game.scheduledAt);
    const later = games.filter((g) => Date.parse(g.scheduledAt) > from);
    for (let i = at; i < periods.length && !again; i++) {
      const { periodIndex, periodLabel } = periods[i]!;
      const g = buildWinGraph(analysis.teams, later, { gameTypes, throughPeriod: periodIndex });
      if (findHamiltonianCycle(g.out, g.inn).kind === 'found') {
        again = { step: i + 1, label: periodLabel };
      }
    }
  }

  return {
    season: season.season,
    outcome: 'closed',
    closed: {
      step: at + 1,
      label: closing.periodLabel,
      game: edge && {
        winner: teams[edge.winner]!.nickname,
        winnerId: teams[edge.winner]!.franchiseId,
        loser: teams[edge.loser]!.nickname,
        score: [Math.max(home, away), Math.min(home, away)],
      },
    },
    holdouts: holdoutsAt(at - 1),
    again,
  };
}

/** How a league's seasons go when every game is a coin flip, on its real schedules. */
export interface CoinFlips {
  seasons: number;
  /** closedBy[i]: how many had closed by the end of step i + 1. */
  closedBy: number[];
}

/** The league's history file, `/data/<league>/history.json`. Seasons are oldest first. */
export interface LeagueHistory {
  seasons: SeasonHistory[];
  /** The newest season's teams. */
  teams: Pick<SeasonTeam, 'franchiseId' | 'abbr' | 'nickname' | 'colors'>[];
  coinFlips: CoinFlips | null;
}
