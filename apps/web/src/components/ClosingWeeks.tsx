import type { SeasonHistory } from '@sports-parity/core';
import { useState } from 'react';
import { Link } from 'react-router';
import { apartText, holdoutsText, stepName, type LifetimeStats } from '../data/history';
import { periodSlug } from '../data/periodSlug';
import styles from './ClosingWeeks.module.css';

/** More rings than this on one week pile up several across instead of one. */
const TALL = 7;

interface Props {
  leagueId: string;
  stats: LifetimeStats;
}

const short = (s: SeasonHistory) => `’${s.season.slice(-2)}`;

/** What a season's ring says when pointed at, and to screen readers. */
function describe(s: SeasonHistory): string {
  if (!s.closed) {
    if (s.groups) return `never closed. ${apartText(s.groups)}.`;
    return `never closed. Holding out: ${holdoutsText(s.holdouts)}.`;
  }
  const { game, label } = s.closed;
  if (!game) return `closed ${label}.`;
  return `closed ${label}, when the ${game.winner} beat the ${game.loser} ${game.score.join('–')}.`;
}

/**
 * Every season as a small ring, stacked on the week its circle closed: whole if it closed, with a
 * gap if it never did. Weeks run across on wide screens and down on phones. Each ring opens its
 * season at that week.
 */
export function ClosingWeeks({ leagueId, stats }: Props) {
  const [shown, setShown] = useState<SeasonHistory | null>(null);
  if (!stats.earliest || !stats.latest) return null;
  const { earliest, latest, typical } = stats;
  const name = stepName(leagueId);
  const columns: { key: string; label: string; typical?: boolean; seasons: SeasonHistory[] }[] = [];
  for (let step = earliest.step; step <= latest.step; step++) {
    columns.push({
      key: String(step),
      label: String(step),
      typical: step === typical,
      seasons: stats.closed.filter((s) => s.closed.step === step),
    });
  }
  if (stats.never.length) columns.push({ key: 'never', label: 'Never', seasons: stats.never });

  const tall = columns.some((c) => c.seasons.length > TALL);

  return (
    <figure className={styles.figure}>
      <ol className={styles.weeks} data-tall={tall || undefined}>
        {columns.map((c) => (
          <li
            key={c.key}
            className={styles.week}
            data-typical={c.typical || undefined}
            data-never={c.key === 'never' || undefined}
            data-empty={c.seasons.length === 0 || undefined}
          >
            <span className={styles.label}>
              {c.key !== 'never' && <span className={styles.unit}>{name} </span>}
              {c.label}
              {c.typical && <span className={styles.typical}>Typical</span>}
            </span>
            <ul className={styles.stack}>
              {c.seasons.map((s) => (
                <li key={s.season}>
                  <Link
                    className={styles.season}
                    to={`/${leagueId}/${s.season}${s.closed ? `/${periodSlug(s.closed.label)}` : ''}`}
                    aria-label={`${short(s)} season: ${describe(s)}`}
                    onPointerEnter={() => setShown(s)}
                    onPointerLeave={() => setShown(null)}
                    onFocus={() => setShown(s)}
                    onBlur={() => setShown(null)}
                  >
                    <svg viewBox="0 0 48 48" aria-hidden="true">
                      <circle cx="24" cy="24" r="21" pathLength="100" />
                    </svg>
                    <span>{short(s)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <figcaption className={styles.caption} aria-hidden="true">
        {shown ? (
          <>
            <strong>{shown.season}</strong> {describe(shown)}
          </>
        ) : (
          `Each ring is a season, on the ${name} its circle closed. Pick one to see it.`
        )}
      </figcaption>
    </figure>
  );
}
