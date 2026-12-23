import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { gamesAwayText, stripBars, type WeekAway } from './strip';
import styles from './Scrubber.module.css';

interface Props {
  labels: string[];
  /** Games away after each week, in step with `labels`; undefined while being worked out. */
  gamesAway: readonly WeekAway[];
  index: number;
  playing: boolean;
  onChange: (index: number) => void;
  onTogglePlay: () => void;
}

/**
 * Week scrubber: a native range input (keyboard and screen-reader friendly) plus play/step, over
 * a chart of games away with one bar per week. Until the values arrive the bars are even blocks.
 *
 * The input is see-through and its handle is exactly one bar wide, which puts the handle's center
 * on bar i's center for value i (a range thumb's center runs from thumb/2 to width - thumb/2), so
 * a click or drag always lands on the week under the pointer.
 */
export function Scrubber({ labels, gamesAway, index, playing, onChange, onTogglePlay }: Props) {
  const last = labels.length - 1;
  const weeks = Math.max(1, labels.length);
  const rangeRef = useRef<HTMLInputElement>(null);
  const [width, setWidth] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const bars = useMemo(() => stripBars(gamesAway), [gamesAway]);
  const away = gamesAwayText(gamesAway[index]);
  useEffect(() => {
    const el = rangeRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div className={styles.bar} role="group" aria-label="Season timeline">
      <button
        type="button"
        className={styles.button}
        onClick={() => onChange(Math.max(0, index - 1))}
        disabled={index <= 0}
        aria-label="Previous week"
      >
        ‹
      </button>
      <button
        type="button"
        className={`${styles.button} ${styles.play}`}
        onClick={onTogglePlay}
        aria-label={playing ? 'Pause' : 'Play the season'}
        aria-pressed={playing}
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <button
        type="button"
        className={styles.button}
        onClick={() => onChange(Math.min(last, index + 1))}
        disabled={index >= last}
        aria-label="Next week"
      >
        ›
      </button>
      <div
        className={styles.strip}
        style={{ '--weeks': weeks, '--block': `${width / weeks}px` } as CSSProperties}
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse' || width === 0) return;
          const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
          setHovered(Math.min(last, Math.max(0, Math.floor((x / width) * weeks))));
        }}
        onPointerLeave={() => setHovered(null)}
      >
        <div className={styles.bars} aria-hidden="true">
          {labels.map((label, i) => {
            const bar = bars[i];
            return (
              <span
                key={label}
                className={styles.week}
                data-kind={bar?.kind ?? 'loading'}
                data-at={i < index ? 'past' : i === index ? 'current' : 'ahead'}
                data-hovered={i === hovered || undefined}
              >
                <span
                  className={styles.fill}
                  style={
                    bar?.kind === 'open'
                      ? ({ '--height': `${bar.height * 100}%` } as CSSProperties)
                      : undefined
                  }
                />
              </span>
            );
          })}
        </div>
        <input
          ref={rangeRef}
          className={styles.range}
          type="range"
          min={0}
          max={Math.max(0, last)}
          step={1}
          value={index}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Week"
          aria-valuetext={away ? `${labels[index]}, ${away}` : labels[index]}
        />
        {hovered !== null && labels[hovered] && (
          <div
            className={styles.tip}
            aria-hidden="true"
            style={{ '--at': `${((hovered + 0.5) / weeks) * 100}%` } as CSSProperties}
          >
            {gamesAway[hovered] !== undefined && (
              <strong>{gamesAwayText(gamesAway[hovered])}</strong>
            )}
            <span>{labels[hovered]}</span>
          </div>
        )}
      </div>
      <output className={styles.label} aria-live="polite">
        {labels[index] ?? '—'}
        {/* Read out by the slider and the headline; saying it here too would repeat it. */}
        <span className={styles.away} aria-hidden="true">
          {away}
        </span>
      </output>
    </div>
  );
}
