import type { Env } from './env';

/** A path that names a file, like `/assets/index-abc.js`; none of the app's own routes do. */
const NAMES_A_FILE = /\.[a-z0-9]+$/i;

/**
 * Requests that match no static file. The app's routes (`/nfl/2025/week-8`) get its HTML and are
 * drawn in the browser. A missing file gets a real 404: answering with the HTML instead would
 * hand it out as a script, cached for a year, to a tab that was open across a deploy.
 */
export async function serveSite(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/assets/') || NAMES_A_FILE.test(url.pathname)) {
    return new Response('Not found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    });
  }
  return env.ASSETS.fetch(new Request(url.origin, request));
}
