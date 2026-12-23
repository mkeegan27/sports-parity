import { Link } from 'react-router';
import type { ClosedSeason, Team } from '../data/history';
import { periodSlug } from '../data/periodSlug';
import { readableTextOn } from '../theme/tokens';
import styles from './Closers.module.css';

interface Props {
  leagueId: string;
  closed: readonly ClosedSeason[];
  /** Every team with the seasons it closed, most first. */
  closers: readonly { team: Team; seasons: string[] }[];
}

/** The board: every team in the league, lit once it has won a game that closed the circle. */
export function Closers({ leagueId, closed, closers }: Props) {
  const weekOf = new Map(closed.map((s) => [s.season, periodSlug(s.closed.label)]));
  return (
    <ul className={styles.board}>
      {closers.map(({ team, seasons }) => (
        <li key={team.franchiseId} data-closed={seasons.length > 0 || undefined}>
          <span
            className={styles.disc}
            aria-hidden="true"
            style={
              seasons.length > 0
                ? {
                    background: team.colors.primary,
                    color: readableTextOn(team.colors.primary),
                  }
                : undefined
            }
          >
            {team.abbr}
          </span>
          <span className={styles.name}>{team.nickname}</span>
          <span className={styles.seasons}>
            {seasons.length === 0
              ? 'Never'
              : seasons.map((s) => (
                  <Link key={s} to={`/${leagueId}/${s}/${weekOf.get(s)}`}>
                    {s}
                  </Link>
                ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
