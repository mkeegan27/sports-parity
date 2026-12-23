import type { GamesAway, GameType, SeasonAnalysis, SeasonData } from '@sports-parity/core';
import { useEffect, useState } from 'react';
import type { AwayReply, AwayRequest } from './fastest';

interface Season {
  data: SeasonData;
  analysis: SeasonAnalysis;
}

const NONE: readonly (GamesAway | undefined)[] = [];

/**
 * Games away at the end of every week of `season`, lined up with `analysis.periods`, worked out
 * in a Web Worker. A week is undefined until its answer arrives. When new results arrive for the
 * season on screen, each week keeps its last answer until the new one replaces it, so a live
 * score doesn't make the numbers flicker.
 */
export function useGamesAway(
  season: Season | null,
  gameTypes: readonly GameType[],
): readonly (GamesAway | undefined)[] {
  const [state, setState] = useState<{ key: string; away: (GamesAway | undefined)[] } | null>(null);
  const key = season ? `${season.data.league}/${season.data.season}/${gameTypes.join()}` : null;

  useEffect(() => {
    if (!season || key === null) return;
    // A worker per question: leaving a season stops its search instead of queueing behind it.
    const worker = new Worker(new URL('./pathWorker.ts', import.meta.url), { type: 'module' });
    const periodIndexes = season.analysis.periods.map((p) => p.periodIndex);
    worker.addEventListener('message', (e: MessageEvent<AwayReply>) => {
      const { index, away } = e.data;
      setState((s) => {
        const next = s?.key === key ? s.away.slice(0, periodIndexes.length) : [];
        next[index] = away;
        return { key, away: next };
      });
    });
    const req: AwayRequest = {
      kind: 'away',
      season: season.data,
      gameTypes: [...gameTypes],
      periodIndexes,
    };
    worker.postMessage(req);
    return () => worker.terminate();
  }, [season, key, gameTypes]);

  return state && state.key === key ? state.away : NONE;
}
