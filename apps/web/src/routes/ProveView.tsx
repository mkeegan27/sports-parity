import {
  NFL,
  proveBetter,
  type GameType,
  type LeagueConfig,
  type SeasonAnalysis,
  type SeasonData,
  type SeasonTeam,
} from '@sports-parity/core';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { LoadError } from '../components/LoadError';
import { countedGameTypes, LEAGUES } from '../data/leagues';
import {
  boldestClaim,
  makeReel,
  randomClaim,
  recordText,
  shareText,
  whyNoProof,
  winScore,
  type Reel,
} from '../data/proof';
import { proofImage } from '../data/proofImage';
import { capture, play, spin, type Before, type ProofMove } from '../data/proofMotion';
import { useLatest } from '../data/useLatest';
import { useMedia } from '../data/useMedia';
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
  const latest = useLatest(league && !league.resultsOnly ? league.id : null);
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

  // How the page got to this pair rides along with the navigation, so the teams and their
  // animation always change together. The entry the page opened on (or reloaded) doesn't animate.
  const location = useLocation();
  const [openedOn] = useState(location.key);
  const move =
    location.key === openedOn
      ? null
      : ((location.state as { move?: ProofMove } | null)?.move ?? null);
  const still = useMedia('(prefers-reduced-motion: reduce)');
  const root = useRef<HTMLElement>(null);
  const before = useRef<Before | null>(null);
  const show = (a: number, b: number, how: ProofMove) => {
    before.current = !still && root.current ? capture(root.current) : null;
    void navigate(pathFor(a, b), { replace: true, state: still ? null : { move: how } });
  };
  useLayoutEffect(() => {
    if (before.current && root.current && move) play(root.current, before.current, move);
    before.current = null;
  }, [location.key, move]);

  const swap = () => show(to, from, { kind: 'swap' });
  // Picking the team already on the other side trades places.
  const pickFrom = (i: number) => {
    if (i === to) swap();
    else show(i, to, { kind: 'spin', better: makeReel(teams, from, i, 4, 650), proofWaits: false });
  };
  const pickTo = (i: number) => {
    if (i === from) swap();
    else show(from, i, { kind: 'spin', worse: makeReel(teams, to, i, 4, 650), proofWaits: false });
  };
  const randomize = () => {
    const pair = graph && randomClaim(graph, games, { from, to });
    if (!pair) return;
    // The second reel runs on after the first has stopped.
    show(pair.from, pair.to, {
      kind: 'spin',
      better: makeReel(teams, from, pair.from, 14, 1200),
      worse: makeReel(teams, to, pair.to, 22, 1900),
      proofWaits: true,
    });
  };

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
  const reels = move?.kind === 'spin' ? move : null;
  const wait = reels?.proofWaits ? Math.max(reels.better?.ms ?? 0, reels.worse?.ms ?? 0) : 0;
  /** The chain draws itself from the top, or fills in around teams that are moving. */
  const enter = move && !wait ? 'fill' : 'draw';

  return (
    <main ref={root} className={styles.main} style={{ '--wait': `${wait}ms` } as CSSProperties}>
      <div className={styles.claimSide}>
        <h1 className={styles.claim}>
          <span className={styles.line}>
            The{' '}
            <TeamPicker
              label="Better team"
              teams={teams}
              value={from}
              onChange={pickFrom}
              reel={reels?.better}
            />
          </span>{' '}
          <span className={styles.line} data-between>
            are better than
          </span>{' '}
          <span className={styles.line}>
            the{' '}
            <TeamPicker
              label="Worse team"
              teams={teams}
              value={to}
              onChange={pickTo}
              reel={reels?.worse}
              end={
                <span className={styles.end} data-move="end">
                  .
                </span>
              }
            />
          </span>
        </h1>
        <p className={styles.verdict} aria-live="polite">
          <span key={`${from}-${to}`} className={styles.verdictText}>
            {proof
              ? wins === 1
                ? 'Proven: they beat them.'
                : `Proven in ${wins} wins.`
              : `Not proven. ${whyNoProof(graph, teams, from, to, seasonOver)}`}
          </span>
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={swap}>
            Prove the opposite
          </button>
          <button type="button" className={styles.button} onClick={randomize}>
            Random teams
          </button>
        </div>
      </div>

      {proof && (
        // A new pair is a new list, so the chain draws itself again.
        <ol
          key={`${from}-${to}`}
          className={styles.chain}
          aria-label="The proof"
          data-chain
          data-enter={enter}
        >
          {proof.map((edge, i) => {
            const game = games.get(edge.gameId)!;
            const score = winScore(edge, games);
            return (
              <li key={edge.gameId} className={styles.step} style={{ '--i': i } as CSSProperties}>
                <span className={styles.visuallyHidden}>
                  {teams[edge.winner]!.nickname} beat {teams[edge.loser]!.nickname} {score},{' '}
                  {game.period.label}
                </span>
                <TeamNode
                  team={teams[edge.winner]!}
                  record={recordText(records[edge.winner])}
                  index={edge.winner}
                  end={i === 0}
                />
                <span className={styles.win} aria-hidden="true">
                  <span className={styles.beat}>beat</span>
                  <span className={styles.score}>{score}</span>
                  <span className={styles.when}>{game.period.label}</span>
                </span>
              </li>
            );
          })}
          <li className={styles.step} style={{ '--i': wins } as CSSProperties} aria-hidden="true">
            <TeamNode team={worse} record={recordText(records[to])} index={to} end />
          </li>
        </ol>
      )}

      <div className={styles.actionSide} data-move="actions">
        {proof && (
          <div className={styles.actions}>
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
          </div>
        )}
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

interface NodeProps {
  team: SeasonTeam;
  record: string;
  index: number;
  /** One of the two teams compared, which trade places when the claim is turned around. */
  end: boolean;
}

function TeamNode({ team, record, index, end }: NodeProps) {
  return (
    <span
      className={styles.team}
      aria-hidden="true"
      data-move={`team-${index}`}
      data-trades={end || undefined}
    >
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
  /** Spin to the team through these names. */
  reel?: Reel | undefined;
  /** Punctuation that must stay on the name's line. */
  end?: ReactNode;
}

/** A team name inside the headline that opens a native picker: a select laid over the word. */
function TeamPicker({ label, teams, value, onChange, reel, end }: PickerProps) {
  const picker = useRef<HTMLSpanElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const strip = useRef<HTMLSpanElement>(null);
  const width = useRef<number>(undefined);
  useLayoutEffect(() => {
    const el = picker.current;
    if (!el) return;
    const oldWidth = width.current;
    width.current = el.getBoundingClientRect().width;
    if (reel && word.current && strip.current) {
      return spin(el, word.current, strip.current, reel, oldWidth);
    }
  }, [reel, value]);
  const sorted = teams
    .map((team, i) => ({ team, i }))
    .sort((a, b) => a.team.name.localeCompare(b.team.name));
  return (
    <span className={styles.pickerWord}>
      <span ref={picker} className={styles.picker} data-move={`name-${value}`} data-trades>
        <span ref={word} className={styles.word} aria-hidden="true">
          {teams[value]!.nickname}
        </span>
        {reel && (
          <span className={styles.window} aria-hidden="true">
            <span ref={strip} className={styles.strip}>
              {/* The names run downward, so the last one is on top. */}
              {reel.names.toReversed().map((name, i) => (
                <span key={i}>{name}</span>
              ))}
            </span>
          </span>
        )}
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
