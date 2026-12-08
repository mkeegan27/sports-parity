import { expect, openRing, test } from './fixtures';

const autoScroll = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: /Auto-scroll|Pause/ });

test.describe('with motion', () => {
  test('following the chain zooms in and scrolls on its own', async ({ page }) => {
    const stage = await openRing(page);
    await page.getByRole('button', { name: /Follow the (chain|circle)/ }).click();
    await expect(stage).toHaveAttribute('data-view', 'reel');
    await expect(autoScroll(page)).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('following the chain cuts to the reel and stays put', async ({ page }) => {
    const stage = await openRing(page);
    await page.getByRole('button', { name: /Follow the (chain|circle)/ }).click();
    await expect(stage).toHaveAttribute('data-view', 'reel');
    await expect(autoScroll(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('turning it on while the page is open takes effect right away', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const stage = await openRing(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(stage).toHaveAttribute('data-ring', 'ready');
    await page.getByRole('button', { name: /Follow the (chain|circle)/ }).click();
    await expect(autoScroll(page)).toHaveAttribute('aria-pressed', 'false');
  });
});
