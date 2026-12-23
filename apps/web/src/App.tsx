import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { LeagueView } from './routes/LeagueView';

// Their own chunks, so the season page's first load doesn't carry them.
const ProveView = lazy(() => import('./routes/ProveView'));
const StatsView = lazy(() => import('./routes/StatsView'));

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/nfl" replace />} />
        <Route
          path="/:league/:season/prove/:better?/:worse?"
          element={
            <Suspense fallback={null}>
              <ProveView />
            </Suspense>
          }
        />
        <Route
          path="/:league/stats"
          element={
            <Suspense fallback={null}>
              <StatsView />
            </Suspense>
          }
        />
        <Route path="/:league/:season?/:week?" element={<LeagueView />} />
        <Route path="*" element={<Navigate to="/nfl" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
