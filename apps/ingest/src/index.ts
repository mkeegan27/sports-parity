/**
 * The site's Worker. Static files are served by Cloudflare directly. This code gets `/data/*`,
 * so the current season can carry live results, and whatever matches no file: the app's own
 * routes. A cron runs the ingest every minute for the league whose turn it is (each comes up every
 * five minutes); it checks ESPN only when a game is on or a periodic sweep is due.
 */
import '@sports-parity/core/english-errors';
import type { Env, WaitUntil } from './env';
import { runIngest } from './ingest';
import { leaguesDue } from './leagues';
import { serveData } from './serve';
import { serveSite } from './site';

const fetchText = async (url: string) => {
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`GET ${url}: ${res.status}`);
  return res.text();
};

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    return pathname.startsWith('/data/') ? serveData(request, env) : serveSite(request, env);
  },

  scheduled(controller: { scheduledTime: number }, env: Env, ctx: WaitUntil): void {
    const now = new Date(controller.scheduledTime);
    // Each league on its own, so one failing source can't hold up another.
    for (const league of leaguesDue(now)) {
      ctx.waitUntil(
        runIngest(env, now, fetchText, league).then(
          (result) => console.log(league.id, JSON.stringify(result)),
          (error: unknown) => console.error(`ingest failed: ${league.id}`, error),
        ),
      );
    }
  },
};
