import { seasonHistory, type LeagueConfig, type LeagueHistory } from '@sports-parity/core';
import { useEffect, useMemo, useState } from 'react';
import { withSeason } from './history';
import { useLatest } from './useLatest';
import { useSeason } from './useSeason';

type Loaded = { key: string; history: LeagueHistory | null };

/**
 * A league's history: the file built with the site, with the newest season worked out again from
 * its current results, which may be newer than the build. Null if the file couldn't be loaded,
 * undefined while loading.
 */
export function useHistory(league: LeagueConfig): LeagueHistory | null | undefined {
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
  }, [league]);
  const history = loaded?.key === league.id ? loaded.history : undefined;

  // Only once the Worker names the live season; without it the built file is all there is.
  const latest = useLatest(league.id);
  const current = useSeason(league, latest?.season || undefined, latest?.changedAt ?? undefined);
  return useMemo(() => {
    if (!history || current.state !== 'ready') return history;
    return withSeason(history, seasonHistory(current.value.data, league.defaultGameTypes));
  }, [history, current, league]);
}
