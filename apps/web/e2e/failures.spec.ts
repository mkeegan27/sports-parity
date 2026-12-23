import AxeBuilder from '@axe-core/playwright';
import { expect, openRing, SEASON, test } from './fixtures';

// These break things on purpose, so the console errors that follow are expected.
test.afterEach(({ consoleErrors }) => {
  consoleErrors.length = 0;
});

test('a tab left open across a deploy reloads into the page it was going to', async ({ page }) => {
  // The old tab's file is gone until the page has loaded again, with the new build.
  let reloaded = false;
  await page.route(/\/assets\/ProveView-.*\.js/, (route) =>
    reloaded ? route.continue() : route.fulfill({ status: 404, body: 'Not found' }),
  );
  await openRing(page);
  page.on('domcontentloaded', () => (reloaded = true));
  await page
    .getByRole('navigation', { name: 'More' })
    .getByRole('link', { name: 'Prove it' })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('are better than the');
  await expect(page).toHaveURL(/\/prove/);
  expect(reloaded).toBe(true);
});

test('a page whose code never loads says so instead of going blank', async ({ page }) => {
  await page.route(/\/assets\/ProveView-.*\.js/, (route) => route.abort());
  await openRing(page);
  await page
    .getByRole('navigation', { name: 'More' })
    .getByRole('link', { name: 'Prove it' })
    .click();
  await expect(page.getByRole('heading', { name: /didn’t load/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.getByRole('link', { name: 'Current season' }).click();
  await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'ready');
});

test('season data that fails to load can be retried', async ({ page }) => {
  let down = true;
  await page.route('**/data/**', (route) => (down ? route.abort() : route.continue()));
  await page.goto(SEASON);
  await expect(page.getByText('Could not load season data.')).toBeVisible();
  down = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'ready');
});

test('a season that does not exist points to the current one', async ({ page, browserName }) => {
  await page.goto('/nfl/1950');
  await expect(page.getByText('No 1950 season for the NFL here.')).toBeVisible();
  if (browserName === 'chromium') {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.getByRole('link', { name: 'Current season' }).click();
  await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'ready');
});

test('the ring comes back after the browser drops its graphics context', async ({ page }) => {
  const stage = await openRing(page);
  await stage.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    canvas.dataset.lost = 'true';
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    // Firefox has no WebGL on CI, so the ring is drawn without it there: send the event alone.
    if (gl) gl.getExtension('WEBGL_lose_context')!.loseContext();
    else canvas.dispatchEvent(new Event('webglcontextlost'));
  });
  await expect(stage.locator('canvas:not([data-lost])')).toBeVisible();
  await expect(stage).toHaveAttribute('data-ring', 'ready');
  await expect(stage.locator('canvas')).toHaveCount(1);
});
