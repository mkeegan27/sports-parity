import { expect, openRing, SEASON, test } from './fixtures';

test('the home page opens the latest NFL season', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/nfl/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the ring loads its renderer after the page, then draws', async ({ page }) => {
  const stage = await openRing(page);
  await expect(stage.locator('canvas')).toBeVisible();
  // The drawing has a text alternative.
  await expect(stage.getByRole('img')).toHaveAttribute('aria-label', /\S/);
});

test('the renderer is not part of the first load', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'script') scripts.push(new URL(r.url()).pathname);
  });
  const response = await page.goto(SEASON);
  // Not in the HTML's scripts or preloads: it's requested once the page is running.
  expect(await response!.text()).not.toMatch(/RingRenderer/);
  await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'ready');
  expect(scripts.some((s) => /RingRenderer-.*\.js$/.test(s))).toBe(true);
});

test('keyboard: ↓ follows the chain, the cards are reachable, Esc goes back', async ({ page }) => {
  const stage = await openRing(page);
  await expect(stage).toHaveAttribute('data-view', 'circle');
  await page.keyboard.press('ArrowDown');
  await expect(stage).toHaveAttribute('data-view', 'reel');

  const cards = page.getByRole('list', { name: /team by team/ }).getByRole('button');
  await expect(cards.first()).toBeVisible();
  await cards.first().focus();
  await expect(cards.first()).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(stage).toHaveAttribute('data-view', 'circle');
});

test('a team card opens its results, and Esc closes them', async ({ page }) => {
  await openRing(page);
  await page.keyboard.press('ArrowDown');
  const card = page
    .getByRole('list', { name: /team by team/ })
    .getByRole('button')
    .first();
  // The card's name starts with what it shows: the team and its record.
  await expect(card).toHaveAccessibleName(/\d+–\d+.*Show results\.$/);
  const team = (await card.evaluate(
    (el) => el.querySelector('span span')?.firstChild?.textContent,
  ))!;
  await card.focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading')).toContainText(team);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('the headline counts down the games away, week by week', async ({ page }) => {
  await openRing(page, `${SEASON}/week-4`);
  const status = page.locator('section[data-tone]');
  await expect(status).toContainText('8 games away');
  await page.keyboard.press('ArrowRight');
  await expect(status).toContainText('3 games away');
});
