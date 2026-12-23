import type { ClosingOdds, LeagueConfig, LeagueOdds, SeasonData } from '@sports-parity/core';
import { useEffect, useState } from 'react';
import type { OddsReply, OddsRequest } from './fastest';

/** A league's odds file, or null while it loads, if it can't, or if the league has no odds. */
export function useLeagueOdds(league: LeagueConfig): LeagueOdds | null {
  const [loaded, setLoaded] = useState<{ id: string; odds: LeagueOdds } | null>(null);
  useEffect(() => {
    if (!league.closingOdds) return;
    let live = true;
    fetch(`/data/${league.id}/odds.json`)
      .then((res) => (res.ok ? (res.json() as Promise<LeagueOdds>) : null))
      .then((odds) => live && odds && setLoaded({ id: league.id, odds }))
      // The page is whole without them.
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [league]);
  return loaded?.id === league.id ? loaded.odds : null;
}

/**
 * The odds from here for the season being played, worked out in a Web Worker from its latest
 * results. Pass null to skip. Null until the answer arrives.
 */
export function useClosingOdds(
  data: SeasonData | null,
  league: LeagueConfig,
  odds: LeagueOdds | null,
): ClosingOdds | null {
  const [state, setState] = useState<{ data: SeasonData; odds: ClosingOdds } | null>(null);
  const start = data && odds?.start.season === data.season ? odds.start.ratings : null;
  useEffect(() => {
    if (!data || !start) return;
    const worker = new Worker(new URL('./pathWorker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (e: MessageEvent<OddsReply>) => {
      setState({ data, odds: e.data.odds });
      if (e.data.done) worker.terminate();
    });
    const { defaultGameTypes } = league;
    const req: OddsRequest = { kind: 'odds', season: data, gameTypes: defaultGameTypes, start };
    worker.postMessage(req);
    return () => worker.terminate();
  }, [data, league, start]);
  return state && state.data === data ? state.odds : null;
}

/** "30%"; long shots and near certainties never round to 0% or 100%. */
export function percent(chance: number): string {
  if (chance < 0.01) return '<1%';
  if (chance > 0.99) return '>99%';
  return `${Math.round(chance * 100)}%`;
}

/** The first week by which the circle is more likely closed than not, if there is one. */
export function likelyBy(odds: ClosingOdds): string | null {
  let sum = 0;
  for (const { label, chance } of odds.periods) if ((sum += chance) > 0.5) return label;
  return null;
}
