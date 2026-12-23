/**
 * Games away after one week: the results still needed for the earliest possible close. 0 once the
 * circle has closed, 'impossible' when no circle can form any more, 'unknown' when it couldn't be
 * worked out, undefined while it is still being worked out.
 */
export type GamesAway = number | 'impossible' | 'unknown' | undefined;

export interface StripBar {
  kind: 'open' | 'closing' | 'closed' | 'impossible' | 'unknown' | 'loading';
  /** Share of the chart's height, 0 to 1. Only open weeks have one. */
  height: number;
}

/** One bar per week on a linear scale from zero to the season's highest value. */
export function stripBars(values: readonly GamesAway[]): StripBar[] {
  const max = Math.max(1, ...values.filter((v) => typeof v === 'number'));
  const closing = values.indexOf(0);
  return values.map((v, i) => {
    if (v === undefined) return { kind: 'loading', height: 0 };
    if (typeof v !== 'number') return { kind: v, height: 0 };
    if (v > 0) return { kind: 'open', height: v / max };
    return { kind: i === closing ? 'closing' : 'closed', height: 0 };
  });
}

/** The value in words, short enough to sit under the week's name. */
export function gamesAwayText(value: GamesAway): string {
  if (value === undefined) return '';
  if (value === 'impossible') return 'Out of reach';
  if (value === 'unknown') return 'Not known';
  if (value === 0) return 'Closed';
  return `${value} ${value === 1 ? 'game' : 'games'} away`;
}
