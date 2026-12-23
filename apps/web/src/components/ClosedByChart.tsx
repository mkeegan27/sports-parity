import { useState } from 'react';
import { stepText } from '../data/history';
import styles from './ClosedByChart.module.css';

interface Props {
  leagueId: string;
  /** Share closed by the end of each step, 0 to 1; both lists cover the same steps. */
  real: readonly number[];
  coinFlips: readonly number[];
}

const percent = (x: number) => (x > 0.99 && x < 1 ? '>99%' : `${Math.round(x * 100)}%`);

/** Two lines: the share of seasons closed by each week, for real and if games were coin flips. */
export function ClosedByChart({ leagueId, real, coinFlips }: Props) {
  const [hovered, setHovered] = useState<number | null>(null);
  const steps = real.length;
  // Step 0 is the start of the season, when nothing has closed.
  const x = (step: number) => (step / steps) * 100;
  const points = (values: readonly number[]) =>
    ['0,100', ...values.map((v, i) => `${x(i + 1)},${100 - v * 100}`)].join(' ');
  const ticks = Array.from({ length: steps }, (_, i) => i + 1).filter((s) => s % 4 === 0);

  return (
    <figure className={styles.figure}>
      <ul className={styles.key} aria-hidden="true">
        <li data-line="real">Real seasons</li>
        <li data-line="coin">Coin flips</li>
      </ul>
      <div
        className={styles.plot}
        aria-hidden="true"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const step = Math.round(((e.clientX - box.left) / box.width) * steps);
          setHovered(Math.min(steps, Math.max(1, step)));
        }}
        onPointerLeave={() => setHovered(null)}
      >
        {[0, 50, 100].map((v) => (
          <span key={v} className={styles.gridline} style={{ bottom: `${v}%` }}>
            <span>{v}%</span>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline data-line="coin" points={points(coinFlips)} />
          <polyline data-line="real" points={points(real)} />
        </svg>
        {ticks.map((s) => (
          <span key={s} className={styles.tick} style={{ left: `${x(s)}%` }}>
            {s}
          </span>
        ))}
        {hovered !== null && (
          <>
            <span className={styles.cursor} style={{ left: `${x(hovered)}%` }} />
            {(['coin', 'real'] as const).map((line) => (
              <span
                key={line}
                className={styles.dot}
                data-line={line}
                style={{
                  left: `${x(hovered)}%`,
                  bottom: `${(line === 'real' ? real : coinFlips)[hovered - 1]! * 100}%`,
                }}
              />
            ))}
            <span
              className={styles.tip}
              data-side={hovered > steps / 2 ? 'left' : 'right'}
              style={{ left: `${x(hovered)}%` }}
            >
              <span>Closed by {stepText(leagueId, hovered)}</span>
              <span data-line="real">{percent(real[hovered - 1]!)} of real seasons</span>
              <span data-line="coin">{percent(coinFlips[hovered - 1]!)} of coin flips</span>
            </span>
          </>
        )}
      </div>
      <table className={styles.visuallyHidden}>
        <caption>Share of seasons whose circle had closed</caption>
        <thead>
          <tr>
            <th scope="col">By the end of</th>
            <th scope="col">Real seasons</th>
            <th scope="col">Coin flips</th>
          </tr>
        </thead>
        <tbody>
          {real.map((v, i) => (
            <tr key={i}>
              <th scope="row">{stepText(leagueId, i + 1)}</th>
              <td>{percent(v)}</td>
              <td>{percent(coinFlips[i]!)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
