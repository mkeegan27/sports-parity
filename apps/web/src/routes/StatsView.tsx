import type { LeagueConfig, LeagueHistory } from '@sports-parity/core';
import { useEffect, useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ClosedByChart } from '../components/ClosedByChart';
import { Closers } from '../components/Closers';
import { ClosingWeeks } from '../components/ClosingWeeks';
import { LoadError } from '../components/LoadError';
import {
  apartText,
  closedShare,
  closers,
  coinFlipMedian,
  holdoutsText,
  allTimeStats,
  listText,
  longestShots,
  stepName,
  stepText,
  unbroken,
} from '../data/history';
import { LEAGUES } from '../data/leagues';
import { periodSlug } from '../data/periodSlug';
import { percent } from '../data/useClosingOdds';
import { useHistory } from '../data/useHistory';
import styles from './StatsView.module.css';

/** All-time stats: how often a league's circle closes, how long it takes, and what holds it up. */
export default function StatsView() {
  const league = LEAGUES[useParams().league ?? ''];
  if (!league) return <Navigate to="/nfl" replace />;
  return <LeagueStats key={league.id} league={league} />;
}

function LeagueStats({ league }: { league: LeagueConfig }) {
  const { history, retry } = useHistory(league);
  const name = league.id.toUpperCase();
  useEffect(() => {
    const before = document.title;
    document.title = `${name} all-time stats | Circle of Parity`;
    return () => {
      document.title = before;
    };
  }, [name]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.wordmark} to={`/${league.id}`}>
          <span className={styles.mark} aria-hidden="true" />
          Circle of Parity
        </Link>
        <nav className={styles.leagues} aria-label="League">
          {Object.values(LEAGUES).map((l) => (
            <Link
              key={l.id}
              to={`/${l.id}/stats`}
              aria-current={l.id === league.id ? 'page' : undefined}
            >
              {l.id.toUpperCase()}
            </Link>
          ))}
        </nav>
      </header>
      <main className={styles.main}>
        {history ? (
          <Stats league={league} history={history} />
        ) : (
          <div aria-live="polite">
            {history === null ? (
              <LoadError leagueId={league.id} onRetry={retry} />
            ) : (
              <p className={styles.note}>Loading…</p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function Stats({ league, history }: { league: LeagueConfig; history: LeagueHistory }) {
  const { seasons, coinFlips } = history;
  const stats = useMemo(() => allTimeStats(seasons), [seasons]);
  const { closed, never, settled, typical, earliest, latest, waited, twice, usualHoldouts } = stats;
  const unit = stepName(league.id);
  const step = (n: number) => stepText(league.id, n);
  const board = closers(stats, history.teams);
  const lit = board.filter((t) => t.seasons.length > 0);
  const top = lit.filter((t) => t.seasons.length === lit[0]!.seasons.length);
  const current = new Set(history.teams.map((t) => t.franchiseId));
  const folded = new Set(
    closed.flatMap(({ closed: { game } }) =>
      game && !current.has(game.winnerId) ? [game.winner] : [],
    ),
  );
  const shots = longestShots(stats, 5);
  const chance = coinFlips && coinFlipMedian(coinFlips);

  if (typical === null || !earliest || !latest) {
    return <h1 className={styles.title}>No circle has closed yet.</h1>;
  }

  const comparison = (() => {
    if (chance === null) return null;
    const gap = typical - chance;
    const size = `${Math.abs(gap)} ${unit}${Math.abs(gap) === 1 ? '' : 's'}`;
    if (gap > 0) return `Real seasons take ${size} longer than chance`;
    if (gap < 0) return `Real seasons close ${size} sooner than chance`;
    return 'Real seasons close about as fast as chance';
  })();

  return (
    <>
      <section>
        <h1 className={styles.title}>
          The circle has closed in {closed.length} of {settled} {league.id.toUpperCase()} seasons,
          usually around {step(typical)}.
        </h1>
        <ClosingWeeks leagueId={league.id} stats={stats} />
      </section>

      <section className={styles.facts}>
        {never.length > 0 && never.every((s) => s.holdouts.length > 0) && (
          <div>
            <h2 className={styles.heading}>Only a perfect record has stopped it</h2>
            <p>
              A team that never loses, or never wins, can’t be part of a loop.{' '}
              {listText(never.map((s) => `${holdoutsText(s.holdouts)} in ${s.season}`)).replace(
                /^t/,
                'T',
              )}{' '}
              kept it open to the end.
            </p>
          </div>
        )}
        {never.length > 0 && never.every((s) => s.groups) && (
          <div>
            <h2 className={styles.heading}>Only the schedule has stopped it</h2>
            <p>
              In {listText(never.map((s) => s.season))}, the league was split into groups that never
              played each other, so no loop could reach every team.
            </p>
          </div>
        )}
        <div>
          <h2 className={styles.heading}>
            {waited > closed.length / 4
              ? 'It often waits on one team'
              : 'It rarely waits on one team'}
          </h2>
          <p>
            In {waited} of {closed.length} closings, somebody was still winless or unbeaten going
            into the {unit} it closed.
            {usualHoldouts.length === 1 &&
              ` The ${usualHoldouts[0]!.nickname} have held it up most: ${listText(usualHoldouts[0]!.seasons)}.`}
          </p>
        </div>
        <div>
          <h2 className={styles.heading}>
            {twice.length === 0
              ? 'It has never closed twice'
              : twice.length <= closed.length / 4
                ? 'Closing twice is rare'
                : twice.length <= closed.length / 2
                  ? 'Sometimes it closes twice'
                  : 'It usually closes again'}
          </h2>
          <p>
            Start over after the closing game, and a second circle has{' '}
            {twice.length === 0
              ? 'yet to form before a season ran out.'
              : twice.length > closed.length / 2
                ? `formed in ${twice.length} of ${closed.length} seasons.`
                : `formed in ${twice.length === 1 ? 'one season' : `${twice.length} seasons`}: ${listText(twice.map((s) => s.season))}.`}
          </p>
        </div>
        <div>
          <h2 className={styles.heading}>
            {earliest.step === latest.step
              ? `It has only ever closed on ${step(latest.step)}`
              : `The earliest was ${step(earliest.step)}, the latest ${step(latest.step)}`}
          </h2>
          <p>
            {earliest.step === latest.step
              ? `That was in ${listText(latest.seasons)}.`
              : `Earliest: ${listText(earliest.seasons)}. Latest: ${listText(latest.seasons)}.`}
          </p>
        </div>
      </section>

      {coinFlips && chance !== null && (
        <section className={styles.chance}>
          <div>
            <h2 className={styles.heading}>{comparison}</h2>
            <p>
              If every game were a coin flip, half of all circles would close by {step(chance)}.
              That comes from {coinFlips.seasons.toLocaleString('en-US')} simulated seasons on the
              league’s real schedules.
            </p>
            <p>The chart shows the share of seasons closed by the end of each {unit}.</p>
          </div>
          <ClosedByChart
            leagueId={league.id}
            real={closedShare(stats, coinFlips.closedBy.length)}
            coinFlips={coinFlips.closedBy.map((n) => n / coinFlips.seasons)}
          />
        </section>
      )}

      {lit.length > 0 && (
        <section>
          <h2 className={styles.heading}>
            {lit.length} of {board.length} teams have closed the circle
          </h2>
          <p>
            A team closes it by winning the game that completes the loop.
            {top.length === 1 &&
              ` The ${top[0]!.team.nickname} have done it most: ${top[0]!.seasons.length} times.`}
            {folded.size > 0 && ` The ${listText([...folded])}, who no longer play, closed it too.`}
          </p>
          <Closers leagueId={league.id} closed={closed} closers={board} />
        </section>
      )}

      {shots.length > 0 && (
        <section className={styles.chance}>
          <div>
            <h2 className={styles.heading}>The longest shots</h2>
            <p>
              The least likely closings, by the chance of the circle closing going into that {unit}.
              Each one comes from playing out the {unit}’s games 1,000 times, using ratings built
              from earlier scores.
            </p>
          </div>
          <ol className={styles.shots}>
            {shots.map((s) => (
              <li key={s.season}>
                <strong className={styles.shotChance}>{percent(s.closed.chance!)}</strong>
                <Link to={`/${league.id}/${s.season}/${periodSlug(s.closed.label)}`}>
                  {s.season}
                </Link>
                <span>
                  {s.closed.game &&
                    `${s.closed.game.winner} beat ${s.closed.game.loser} ${unbroken(s.closed.game.score.join('–'))}`}
                  {s.holdouts.length > 0 && (
                    <span className={styles.waited}>
                      Had been waiting on {holdoutsText(s.holdouts)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <h2 className={styles.heading} id="every-season">
          Every season
        </h2>
        <table className={styles.table} aria-labelledby="every-season">
          <thead>
            <tr>
              <th scope="col">Season</th>
              <th scope="col">Closed</th>
              <th scope="col">The game that closed it</th>
            </tr>
          </thead>
          <tbody>
            {[...seasons].reverse().map((s) => (
              <tr key={s.season}>
                <th scope="row">
                  <Link
                    to={`/${league.id}/${s.season}${s.closed ? `/${periodSlug(s.closed.label)}` : ''}`}
                  >
                    {s.season}
                  </Link>
                </th>
                <td>{s.closed?.label ?? (s.outcome === 'open' ? 'Not yet' : 'Never')}</td>
                <td>
                  {s.closed?.game &&
                    `${s.closed.game.winner} beat ${s.closed.game.loser} ${unbroken(s.closed.game.score.join('–'))}`}
                  {s.groups && <span className={styles.waited}>{apartText(s.groups)}</span>}
                  {s.holdouts.length > 0 && !s.groups && (
                    <span className={styles.waited}>
                      {s.outcome === 'closed'
                        ? 'Had been waiting on '
                        : s.outcome === 'open'
                          ? 'Waiting on '
                          : 'Held open by '}
                      {holdoutsText(s.holdouts)}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.note}>
          {league.defaultGameTypes.includes('tournament')
            ? 'Championship Series and regular-season games.'
            : 'Regular seasons only.'}{' '}
          Games are taken in kickoff order; when several kicked off together, the one named can be a
          best guess.
        </p>
      </section>
    </>
  );
}
