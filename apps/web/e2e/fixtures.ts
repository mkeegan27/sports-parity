import { test as base, expect, type Page } from '@playwright/test';

/** A finished season, so results don't change under the tests. */
export const SEASON = '/nfl/2025';

/**
 * Every test fails on a console error or an uncaught exception, so a broken chunk, a bad
 * fetch or a React warning can't pass quietly.
 */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await use(errors);
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Open a page and wait until the ring has loaded its renderer and drawn. */
export async function openRing(page: Page, path = SEASON) {
  await page.goto(path);
  const stage = page.locator('[data-ring]');
  await expect(stage).toHaveAttribute('data-ring', 'ready');
  return stage;
}
