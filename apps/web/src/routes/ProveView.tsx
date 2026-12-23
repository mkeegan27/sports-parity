import {
  NFL,
  proveBetter,
  type GameType,
  type LeagueConfig,
  type SeasonAnalysis,
  type SeasonData,
  type SeasonTeam,
} from '@sports-parity/core';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { LoadError } from '../components/LoadError';
import { countedGameTypes, LEAGUES } from '../data/leagues';
import { boldestClaim, recordText, shareText, whyNoProof, winScore } from '../data/proof';
import { proofImage } from '../data/proofImage';
import { useLatest } from '../data/useLatest';
import { useSeason } from '../data/useSeason';
import { readableTextOn } from '../theme/tokens';
import styles from './ProveView.module.css';

/** URL segment for a team: its franchise id, stable across seasons and renames. */
const teamSlug = (team: SeasonTeam) => team.franchiseId.toLowerCase();

/** "Prove it": pick two teams and get the chain of wins showing one is better than the other. */
export default function ProveView() {
  const params = useParams();
  const league = LEAGUES[params.league ?? ''];
  const season = params.season;
  const [searchParams] = useSearchParams();
  const included = searchParams.get('include') ?? '';
  const gameTypes = useMemo(() => countedGameTypes(league ?? NFL, included), [league, included]);
  const latest = useLatest(league?.id ?? 'nfl');
  const loaded = useSeason(
    league ?? NFL,
    season,
    latest?.season === season ? (latest?.changedAt ?? undefined) : undefined,
    gameTypes,
  );

  if (!league || !season) return <Navigate to="/nfl" replace />;
  const search = included ? `?include=${included}` : '';

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.wordmark} to={`/${league.id}/${season}${search}`}>
          <span className={styles.mark} aria-hidden="true" />
          Circle of Parity
        </Link>
        <span className={styles.season}>
          {league.id.toUpperCase()} {season}
        </span>
      </header>
      {loaded.state === 'ready' ? (
        <Proof
          league={league}
          season={season}
          search={search}
          data={loaded.value.data}
          gameTypes={gameTypes}
          analysis={loaded.value.analysis}
        />
      ) : (
        <main className={styles.main}>
          <div aria-live="polite">
            {loaded.state === 'error' ? (
              <LoadError leagueId={league.id} onRetry={loaded.retry} />
            ) : (
              <p className={styles.note}>Loading…</p>
            )}
          </div>
        </main>
      )}
    </div>
  );
}

interface ProofProps {
  league: LeagueConfig;
  season: string;
  search: string;
  data: SeasonData;
  gameTypes: readonly GameType[];
  analysis: SeasonAnalysis;
}

function Proof({ league, season, search, data, gameTypes, analysis }: ProofProps) {
  const params = useParams();
  const navigate = useNavigate();
  const { teams } = data;
  const games = useMemo(() => new Map(data.games.map((g) => [g.id, g])), [data]);
  const last = analysis.periods.at(-1);
  const graph = last?.graph;

  // The pair in the URL; whatever is missing or unknown comes from the boldest claim there is.
  const suggested = useMemo(
    () => (graph ? boldestClaim(graph, games) : null) ?? { from: 0, to: 1 },
    [graph, games],
  );
  const indexOf = (slug: string | undefined) => teams.findIndex((t) => teamSlug(t) === slug);
  const urlFrom = indexOf(params.better?.toLowerCase());
  const urlTo = indexOf(params.worse?.toLowerCase());
  const from = urlFrom >= 0 ? urlFrom : urlTo === suggested.from ? suggested.to : suggested.from;
  const fallbackTo = from === suggested.to ? suggested.from : suggested.to;
  const to = urlTo >= 0 && urlTo !== from ? urlTo : fallbackTo;

  const proof = useMemo(
    () => (graph ? proveBetter(graph, games, from, to) : null),
    [graph, games, from, to],
  );

  const pathFor = (a: number, b: number) =>
    `/${league.id}/${season}/prove/${teamSlug(teams[a]!)}/${teamSlug(teams[b]!)}${search}`;
  const show = (a: number, b: number) => void navigate(pathFor(a, b), { replace: true });
  // Picking the team already on the other side trades places.
  const pickFrom = (i: number) => show(i, i === to ? from : to);
  const pickTo = (i: number) => show(i === from ? to : from, i);

  const better = teams[from]!;
  const worse = teams[to]!;
  useEffect(() => {
    const before = document.title;
    document.title = `The ${better.nickname} are better than the ${worse.nickname} | Circle of Parity`;
    return () => {
      document.title = before;
    };
  }, [better, worse]);

  if (!graph || !last) {
    return (
      <main className={styles.main}>
        <p className={styles.note}>No results to prove anything with yet.</p>
      </main>
    );
  }
  const { records } = graph;
  const seasonOver = !data.games.some(
    (g) => gameTypes.includes(g.gameType) && g.status !== 'final' && g.status !== 'cancelled',
  );
  const wins = proof?.length ?? 0;

  return (
    <main className={styles.main}>
      <div className={styles.claimSide}>
        <h1 className={styles.claim}>
          The <TeamPicker label="Better team" teams={teams} value={from} onChange={pickFrom} /> are
          better than the{' '}
          <TeamPicker label="Worse team" teams={teams} value={to} onChange={pickTo} end="." />
        </h1>
        <p className={styles.verdict} aria-live="polite">
          {proof
            ? wins === 1
              ? 'Proven: they beat them.'
              : `Proven in ${wins} wins.`
            : `Not proven. ${whyNoProof(graph, teams, from, to, seasonOver)}`}
        </p>
      </div>

      {proof && (
        // A new pair is a new list, so the chain draws itself again.
        <ol key={`${from}-${to}`} className={styles.chain} aria-label="The proof">
          {proof.map((edge, i) => {
            const game = games.get(edge.gameId)!;
            const score = winScore(edge, games);
            return (
              <li key={edge.gameId} className={styles.step} style={{ '--i': i } as CSSProperties}>
                <span className={styles.visuallyHidden}>
                  {teams[edge.winner]!.nickname} beat {teams[edge.loser]!.nickname} {score},{' '}
                  {game.period.label}
                </span>
                <TeamNode team={teams[edge.winner]!} record={recordText(records[edge.winner])} />
                <span className={styles.win} aria-hidden="true">
                  <span className={styles.beat}>beat</span>
                  <span className={styles.score}>{score}</span>
                  <span className={styles.when}>{game.period.label}</span>
                </span>
              </li>
            );
          })}
          <li className={styles.step} style={{ '--i': wins } as CSSProperties} aria-hidden="true">
            <TeamNode team={worse} record={recordText(records[to])} />
          </li>
        </ol>
      )}

      <div className={styles.actionSide}>
        <div className={styles.actions}>
          {proof && (
            <ShareProof
              text={shareText(proof, teams, records)}
              path={pathFor(from, to)}
              fileName={`${teamSlug(better)}-over-${teamSlug(worse)}-${season}.png`}
              image={() =>
                proofImage({
                  claim: `The ${better.nickname} are better than the ${worse.nickname}.`,
                  chain: [from, ...proof.map((e) => e.loser)].map((i, step) => ({
                    team: teams[i]!,
                    record: recordText(records[i]),
                    win: proof[step]
                      ? `${winScore(proof[step], games)}, ${games.get(proof[step].gameId)!.period.label}`
                      : null,
                  })),
                  season: `${league.id.toUpperCase()} ${season}`,
                })
              }
            />
          )}
          <button type="button" className={styles.button} onClick={() => show(to, from)}>
            Prove the opposite
          </button>
        </div>
        <p className={styles.note}>
          {analysis.closedAt
            ? `The circle closed in ${analysis.closedAt.periodLabel}, so every team can prove it’s better than every other.`
            : seasonOver
              ? 'The circle never closed this season, so not every team can prove it’s better.'
              : 'Once the circle closes, every team can prove it’s better than every other.'}
        </p>
      </div>
    </main>
  );
}

function TeamNode({ team, record }: { team: SeasonTeam; record: string }) {
  return (
    <span className={styles.team} aria-hidden="true">
      <span
        className={styles.disc}
        style={{ background: team.colors.primary, color: readableTextOn(team.colors.primary) }}
      >
        {team.abbr}
      </span>
      <span className={styles.name}>{team.nickname}</span>
      <span className={styles.record}>{record}</span>
    </span>
  );
}

interface PickerProps {
  label: string;
  teams: readonly SeasonTeam[];
  value: number;
  onChange: (index: number) => void;
  /** Punctuation that must stay on the name's line. */
  end?: string;
}

/** A team name inside the headline that opens a native picker: a select laid over the word. */
function TeamPicker({ label, teams, value, onChange, end }: PickerProps) {
  const sorted = teams
    .map((team, i) => ({ team, i }))
    .sort((a, b) => a.team.name.localeCompare(b.team.name));
  return (
    <span className={styles.pickerWord}>
      <span className={styles.picker}>
        <span aria-hidden="true">{teams[value]!.nickname}</span>
        <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {sorted.map(({ team, i }) => (
            <option key={team.franchiseId} value={i}>
              {team.name}
            </option>
          ))}
        </select>
      </span>
      {end}
    </span>
  );
}

interface ShareProps {
  text: string;
  path: string;
  fileName: string;
  image: () => Promise<Blob>;
}

/** Share through the device's own sheet where there is one; copy the link or save the picture. */
function ShareProof({ text, path, fileName, image }: ShareProps) {
  const [status, setStatus] = useState('');
  const canShare = typeof navigator.share === 'function';
  const url = new URL(path, window.location.origin).href;

  // Browsers only open the share sheet right after a tap, so the picture is drawn beforehand.
  const draw = useRef(image);
  const picture = useRef<File | null>(null);
  useEffect(() => {
    draw.current = image;
  });
  useEffect(() => {
    let live = true;
    picture.current = null;
    if (canShare) {
      draw
        .current()
        .then((blob) => {
          if (live) picture.current = new File([blob], fileName, { type: 'image/png' });
        })
        .catch(() => {
          // The link is shared without the picture.
        });
    }
    return () => {
      live = false;
    };
  }, [canShare, fileName, text]);

  const share = async () => {
    const files = picture.current ? [picture.current] : [];
    const withPicture = files.length > 0 && navigator.canShare?.({ files });
    try {
      await navigator.share({ text, url, ...(withPicture ? { files } : {}) });
    } catch (error) {
      // Closing the sheet without sharing isn't a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setStatus('Could not share. Copy the link instead.');
      }
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setStatus('Copied the proof and its link.');
    } catch {
      setStatus('Could not copy. The link is in the address bar.');
    }
  };
  const save = async () => {
    try {
      const href = URL.createObjectURL(await image());
      const link = document.createElement('a');
      link.href = href;
      link.download = fileName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(href), 10_000);
      setStatus('Saved the image.');
    } catch {
      setStatus('Could not make the image.');
    }
  };

  return (
    <>
      {canShare && (
        <button type="button" className={styles.primary} onClick={() => void share()}>
          Share
        </button>
      )}
      <button
        type="button"
        className={canShare ? styles.button : styles.primary}
        onClick={() => void copy()}
      >
        Copy
      </button>
      <button type="button" className={styles.button} onClick={() => void save()}>
        Save image
      </button>
      <span className={styles.status} role="status">
        {status}
      </span>
    </>
  );
}
