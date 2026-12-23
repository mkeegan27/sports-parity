import { Link } from 'react-router';
import styles from './Trouble.module.css';

interface Props {
  leagueId: string;
  /** Set when the address names a season the league doesn't have: retrying can't help. */
  missingSeason?: string | undefined;
  onRetry: () => void;
}

/** Why there's no season on screen, and what to do about it. */
export function LoadError({ leagueId, missingSeason, onRetry }: Props) {
  return (
    <div className={styles.message}>
      <p>
        {missingSeason
          ? `No ${missingSeason} season for the ${leagueId.toUpperCase()} here.`
          : 'Could not load season data.'}
      </p>
      <div className={styles.actions}>
        {!missingSeason && (
          <button type="button" className={styles.button} onClick={onRetry}>
            Try again
          </button>
        )}
        <Link className={styles.link} to={`/${leagueId}`}>
          Current season
        </Link>
      </div>
    </div>
  );
}
