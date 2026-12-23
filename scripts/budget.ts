/**
 * Performance budget for the built site: fails when the JavaScript or CSS that ships grows past
 * its limit. Sizes are gzipped, which is close to what a visitor downloads.
 *
 *   pnpm build && pnpm budget
 *
 * Raising a limit is fine when the extra weight is worth it; do it in the same PR and say why.
 */
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const KB = 1024;

/** Limits in gzipped bytes. */
export const BUDGET = {
  /** Everything the first page load waits for: the entry script, its preloads and the CSS. */
  initialJs: 120 * KB,
  initialCss: 8 * KB,
  /** The ring renderer and Pixi, loaded after the page is up, plus each other page's own code. */
  lazyJs: 180 * KB,
  /** The path-search worker. */
  workerJs: 15 * KB,
};

const dist = join(import.meta.dirname, '../apps/web/dist');
const assets = join(dist, 'assets');

const gz = (file: string) => gzipSync(readFileSync(join(assets, file)), { level: 9 }).length;

/** Asset file names the HTML loads up front (scripts, module preloads, stylesheets). */
export function initialAssets(html: string): string[] {
  const refs = html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="\/assets\/([^"]+)"/g);
  return [...new Set([...refs].map((m) => m[1]!))];
}

function main() {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const initial = new Set(initialAssets(html));
  const files = readdirSync(assets);
  const js = files.filter((f) => f.endsWith('.js'));
  const worker = js.filter((f) => f.startsWith('pathWorker-'));
  const sum = (list: string[]) => list.reduce((n, f) => n + gz(f), 0);

  const measured = {
    initialJs: sum(js.filter((f) => initial.has(f))),
    initialCss: sum(files.filter((f) => f.endsWith('.css') && initial.has(f))),
    lazyJs: sum(js.filter((f) => !initial.has(f) && !worker.includes(f))),
    workerJs: sum(worker),
  };

  const rows = (Object.keys(BUDGET) as (keyof typeof BUDGET)[]).map((key) => ({
    key,
    size: measured[key],
    limit: BUDGET[key],
    ok: measured[key] <= BUDGET[key],
  }));
  const kb = (n: number) => `${(n / KB).toFixed(1)} kB`;
  const table = [
    '| Budget | Size (gzip) | Limit | |',
    '| --- | ---: | ---: | --- |',
    ...rows.map((r) => `| ${r.key} | ${kb(r.size)} | ${kb(r.limit)} | ${r.ok ? '✅' : '❌'} |`),
  ].join('\n');
  console.log(table);

  // On GitHub Actions, the table also goes on the run's summary page.
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) appendFileSync(summary, `### Performance budget\n\n${table}\n`);

  const over = rows.filter((r) => !r.ok);
  if (over.length) {
    console.error(`\nOver budget: ${over.map((r) => r.key).join(', ')}`);
    process.exit(1);
  }
}

if (process.argv[1] === import.meta.filename) main();
