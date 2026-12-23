import { describe, expect, it } from 'vitest';
import type { Env } from './env';
import { serveSite } from './site';

const env: Env = {
  ASSETS: {
    fetch: (req) => {
      const { pathname } = new URL(typeof req === 'string' ? req : req.url);
      return Promise.resolve(
        pathname === '/'
          ? new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })
          : new Response(null, { status: 404 }),
      );
    },
  },
};
const get = (path: string) => serveSite(new Request(`https://example.dev${path}`), env);

describe('serveSite', () => {
  it.each(['/nfl', '/nfl/2025/week-8', '/pll/2026/prove/arc/whp?include=playoffs', '/typo'])(
    'answers the app route %s with the page',
    async (path) => {
      const res = await get(path);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');
    },
  );

  it.each(['/assets/ProveView-OLDHASH.js', '/assets/gone', '/sitemap.xml'])(
    'answers the missing file %s with an uncached 404',
    async (path) => {
      const res = await get(path);
      expect(res.status).toBe(404);
      expect(res.headers.get('cache-control')).toBe('no-store');
    },
  );
});
