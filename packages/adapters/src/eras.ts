import type { SeasonTeam } from '@sports-parity/core';

/** How a franchise looked from one season on. */
export interface Era {
  /** The first season, by the year it ended in. */
  from: number;
  abbr: string;
  name: string;
  nickname: string;
  primary: string;
  secondary: string;
}

/** Each franchise's looks, oldest first, by an ID that stays the same through moves and renames. */
export type Eras = Record<string, Era[]>;

/** A franchise as it was in a season, or null if we don't know it. */
export function teamIn(franchises: Eras, franchiseId: string, season: number): SeasonTeam | null {
  const era = franchises[franchiseId]?.filter((e) => e.from <= season).at(-1);
  if (!era) return null;
  return {
    franchiseId,
    abbr: era.abbr,
    name: era.name,
    nickname: era.nickname,
    colors: { primary: era.primary, secondary: era.secondary },
    groups: [],
  };
}

/**
 * One line of a franchise table. `place` and `nickname` make the full name, and colors are hex
 * without the "#".
 */
export const era = (
  from: number,
  abbr: string,
  place: string,
  nickname: string,
  primary: string,
  secondary: string,
): Era => ({
  from,
  abbr,
  name: `${place} ${nickname}`.trim(),
  nickname,
  primary: `#${primary}`,
  secondary: `#${secondary}`,
});
