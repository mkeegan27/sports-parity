import { seasonHistory, type LeagueConfig, type LeagueHistory } from '@sports-parity/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { withSeason } from './history';
import { useLatest } from './useLatest';
import { useSeason } from './useSeason';

type Loaded = { key: string; history: LeagueHistory | null };

/**
 * A league's history: the file built with the site, with the newest season worked out again from
 * its current results, which may be newer than the build. `history` is null if the file couldn't be
 * loaded, undefined while loading.
 */
export function useHistory(league: LeagueConfig): {
  history: LeagueHistory | null | undefined;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  useEffect(() => {
    let live = true;
    const set = (history: LeagueHistory | null) => live && setLoaded({ key: league.id, history });
    fetch(`/data/${league.id}/history.json`)
      .then((res) => (res.ok ? (res.json() as Promise<LeagueHistory>) : null))
      .then(set)
      .catch(() => set(null));
    return () => {
      live = false;
    };
  }, [league, attempt]);
  const built = loaded?.key === league.id ? loaded.history : undefined;

  // Only once the Worker names the live season; without it the built file is all there is.
  const latest = useLatest(league.id);
  const current = useSeason(league, latest?.season || undefined, latest?.changedAt ?? undefined);
  const history = useMemo(() => {
    if (!built || current.state !== 'ready') return built;
    return withSeason(built, seasonHistory(current.value.data, league.defaultGameTypes));
  }, [built, current, league]);
  const retry = useCallback(() => {
    setLoaded(null);
    setAttempt((n) => n + 1);
  }, []);
  return { history, retry };
}
