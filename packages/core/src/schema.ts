import { z } from 'zod/mini';

/**
 * Normalized, league-agnostic data model. Every adapter's output must pass these schemas.
 * Bump SCHEMA_VERSION on any breaking change so stale data files are rejected, not misread.
 */
export const SCHEMA_VERSION = 1;

const isoDateTime = z.iso.datetime({ offset: true });
const hexColor = z.string().check(z.regex(/^#[0-9a-fA-F]{6}$/));
const nonEmpty = () => z.string().check(z.minLength(1));

/** `tournament`: an in-season or off-season event outside the standings (the PLL's Championship Series). */
export const GameTypeSchema = z.enum(['preseason', 'regular', 'postseason', 'tournament']);
export type GameType = z.infer<typeof GameTypeSchema>;

export const GameStatusSchema = z.enum([
  'scheduled',
  'in_progress',
  'final',
  'postponed',
  'cancelled',
]);
export type GameStatus = z.infer<typeof GameStatusSchema>;

export const OutcomeDetailSchema = z.enum(['regulation', 'overtime', 'shootout']);
export type OutcomeDetail = z.infer<typeof OutcomeDetailSchema>;

/** A team as it existed in one season. `franchiseId` is stable across relocations and renames. */
export const SeasonTeamSchema = z.object({
  franchiseId: nonEmpty(),
  abbr: nonEmpty(),
  name: nonEmpty(),
  nickname: nonEmpty(),
  colors: z.object({ primary: hexColor, secondary: hexColor }),
  /** Grouping path, outermost first, labelled by the league config (e.g. ["AFC", "AFC West"]). */
  groups: z.array(z.string()),
});
export type SeasonTeam = z.infer<typeof SeasonTeamSchema>;

/** A point on the league's timeline (NFL: a week). `index` orders periods within a season. */
export const PeriodSchema = z.object({
  index: z.int(),
  label: nonEmpty(),
});
export type Period = z.infer<typeof PeriodSchema>;

export const LiveStateSchema = z.object({
  period: z.string(),
  clock: z.optional(z.string()),
});

export const GameSchema = z
  .object({
    id: nonEmpty(),
    gameType: GameTypeSchema,
    period: PeriodSchema,
    scheduledAt: isoDateTime,
    status: GameStatusSchema,
    home: nonEmpty(),
    away: nonEmpty(),
    neutralSite: z.boolean(),
    /** Present for in-progress and final games. */
    score: z.optional(
      z.object({
        home: z.int().check(z.nonnegative()),
        away: z.int().check(z.nonnegative()),
      }),
    ),
    outcome: z.optional(OutcomeDetailSchema),
    live: z.optional(LiveStateSchema),
    /** IDs of this game in each source, keyed by source name (e.g. { nflverse: "...", espn: "..." }). */
    sourceIds: z.record(z.string(), z.string()),
  })
  .check(
    z.refine((g) => g.home !== g.away, { message: 'home and away must differ' }),
    z.refine((g) => g.status !== 'final' || g.score !== undefined, {
      message: 'final games need a score',
    }),
  );
export type Game = z.infer<typeof GameSchema>;

export const SeasonDataSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    league: nonEmpty(),
    /** Canonical season key used in URLs, e.g. "2026" or "2026-27". */
    season: nonEmpty(),
    generatedAt: isoDateTime,
    sources: z.array(z.object({ name: z.string(), url: z.url(), license: z.optional(z.string()) })),
    teams: z.array(SeasonTeamSchema),
    games: z.array(GameSchema),
  })
  .check(
    z.superRefine((s, ctx) => {
      const ids = new Set(s.teams.map((t) => t.franchiseId));
      if (ids.size !== s.teams.length)
        ctx.addIssue({ code: 'custom', message: 'duplicate franchiseId' });
      const gameIds = new Set<string>();
      for (const g of s.games) {
        if (gameIds.has(g.id))
          ctx.addIssue({ code: 'custom', message: `duplicate game id ${g.id}` });
        gameIds.add(g.id);
        for (const side of [g.home, g.away]) {
          if (!ids.has(side))
            ctx.addIssue({
              code: 'custom',
              message: `game ${g.id} references unknown team ${side}`,
            });
        }
      }
    }),
  );
export type SeasonData = z.infer<typeof SeasonDataSchema>;

/** Parse and validate unknown input (e.g. a fetched JSON file). Throws with readable issues. */
export function parseSeasonData(input: unknown): SeasonData {
  const result = SeasonDataSchema.safeParse(input);
  if (!result.success) {
    throw new Error(`Invalid season data:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
