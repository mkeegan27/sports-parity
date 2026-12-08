import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, openRing, test } from './fixtures';

// One engine is enough for axe: it checks the DOM, which is the same in every browser.
test.skip(({ browserName }) => browserName !== 'chromium', 'axe runs in Chromium only');

const scan = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);

/** Violations as one readable line each: rule, how many elements, and the first one. */
const summarize = (violations: Awaited<ReturnType<AxeBuilder['analyze']>>['violations']) =>
  violations.map(
    (v) => `${v.id} (${v.nodes.length}): ${v.nodes.map((n) => n.html.slice(0, 140)).join(' | ')}`,
  );

test('the circle view has no axe violations', async ({ page }) => {
  await openRing(page);
  expect(summarize((await scan(page).analyze()).violations)).toEqual([]);
});

test('the reel view has no axe violations', async ({ page }) => {
  const stage = await openRing(page);
  await page.keyboard.press('ArrowDown');
  await expect(stage).toHaveAttribute('data-view', 'reel');
  expect(summarize((await scan(page).analyze()).violations)).toEqual([]);
});

test('the team sheet has no axe violations', async ({ page }) => {
  await openRing(page);
  await page.keyboard.press('ArrowDown');
  await page
    .getByRole('list', { name: /team by team/ })
    .getByRole('button')
    .first()
    .focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(summarize((await scan(page).include('dialog').analyze()).violations)).toEqual([]);
});

test('forced colors has no axe violations', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openRing(page);
  // The browser swaps in the system's own colors here, but axe still measures the theme's,
  // so its contrast numbers don't describe what's on screen.
  const results = await scan(page).disableRules(['color-contrast']).analyze();
  expect(summarize(results.violations)).toEqual([]);
});
