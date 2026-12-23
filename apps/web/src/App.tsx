import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ErrorBoundary } from './components/ErrorBoundary';
import { loadChunk } from './data/loadChunk';
import { LeagueView } from './routes/LeagueView';

// Its own chunk, so the season page's first load doesn't carry it.
const ProveView = lazy(() => loadChunk(() => import('./routes/ProveView')));

export function App() {
  return (
    <ErrorBoundary>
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
          <Route path="/:league/:season?/:week?" element={<LeagueView />} />
          <Route path="*" element={<Navigate to="/nfl" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
