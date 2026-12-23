import type { GamesAway, SeasonAnalysis, SeasonTeam, Snapshot } from '@sports-parity/core';

export interface StatusText {
  headline: string;
  detail: string;
  tone: 'complete' | 'blocked' | 'progress';
}

const listNames = (names: string[]) => {
  if (names.length <= 2) return names.join(' and ');
  if (names.length <= 4) return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
};

/** The countdown as a headline, or null when there's no number to give yet. */
function countdown(away: GamesAway | undefined): string | null {
  if (away === 'impossible') return 'No circle this season';
  if (typeof away !== 'number' || away === 0) return null;
  return away === 1 ? '1 game away' : `${away} games away`;
}

/**
 * Plain-language status for the banner (and the ring's text alternative). The headline is how
 * many results the earliest possible close still needs, because the longest chain stalls: it can
 * cover every team for weeks before the circle closes. Until `away` is known, it says less, and
 * if the search gave up it says so, so that never reads as "no circle is possible".
 */
export function describeStatus(
  snapshot: Snapshot,
  teams: readonly SeasonTeam[],
  closedAt: SeasonAnalysis['closedAt'],
  away?: GamesAway,
): StatusText {
  const n = teams.length;
  if (snapshot.status === 'circle') {
    return {
      headline: 'The circle is complete',
      detail: closedAt ? `Closed ${closedAt.periodLabel}.` : `All ${n} teams, each beating the next.`,
      tone: 'complete',
    };
  }
  const count = countdown(away);
  const gaveUp =
    away === 'unknown' ? ' We couldn’t work out how many games away the circle is.' : '';
  const played = (i: number) => {
    const r = snapshot.graph.records[i]!;
    return r.wins + r.losses + r.ties > 0;
  };
  const unbeaten = snapshot.blockers.unbeaten.filter(played).map((i) => teams[i]!.nickname);
  const winless = snapshot.blockers.winless.filter(played).map((i) => teams[i]!.nickname);
  if (unbeaten.length + winless.length > 0) {
    // Team nicknames are plural ("Chargers"), so the verb is always plural.
    const parts: string[] = [];
    if (winless.length) parts.push(`the ${listNames(winless)} are still winless`);
    if (unbeaten.length) parts.push(`the ${listNames(unbeaten)} are still unbeaten`);
    const said = parts.join(', and ');
    return {
      headline: count ?? 'No circle yet',
      detail: `${said[0]!.toUpperCase()}${said.slice(1)}.${gaveUp}`,
      tone: 'blocked',
    };
  }
  if (snapshot.status === 'chain') {
    return {
      headline: count ?? 'Almost there',
      detail: `All ${n} teams in one chain, not yet a loop.${gaveUp}`,
      tone: 'progress',
    };
  }
  return {
    headline: count ?? 'No circle yet',
    detail: `Longest chain: ${snapshot.order.length} of ${n} teams.${gaveUp}`,
    tone: 'progress',
  };
}
