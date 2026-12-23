import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, openRing, SEASON, test } from './fixtures';

const proof = (page: import('@playwright/test').Page) =>
  page.getByRole('list', { name: 'The proof' }).getByRole('listitem');

test('the season page leads to a proof, and back', async ({ page }) => {
  await openRing(page);
  await page
    .getByRole('navigation', { name: 'More' })
    .getByRole('link', { name: 'Prove it' })
    .click();
  await expect(page).toHaveURL(/\/nfl\/2025\/prove$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('are better than the');
  await expect(proof(page).first()).toContainText(/beat .* \d+–\d+/);
  await page.getByRole('link', { name: 'Circle of Parity' }).click();
  await expect(page).toHaveURL(/\/nfl\/2025$/);
});

test('a shared link shows its own two teams', async ({ page }) => {
  await page.goto(`${SEASON}/prove/mia/sf`);
  await expect(page.getByLabel('Better team').locator('option:checked')).toHaveText(/Dolphins/);
  await expect(page.getByLabel('Worse team').locator('option:checked')).toHaveText(/49ers/);
  await expect(page).toHaveTitle(/Dolphins are better than the 49ers/);
});

test('changing teams changes the proof and the link', async ({ page }) => {
  await page.goto(`${SEASON}/prove/mia/sf`);
  await page.getByLabel('Worse team').selectOption({ label: 'Buffalo Bills' });
  await expect(page).toHaveURL(/\/prove\/mia\/buf$/);
  await page.getByRole('button', { name: 'Prove the opposite' }).click();
  await expect(page).toHaveURL(/\/prove\/buf\/mia$/);
  // Picking the team on the other side trades places.
  await page.getByLabel('Better team').selectOption({ label: 'Miami Dolphins' });
  await expect(page).toHaveURL(/\/prove\/mia\/buf$/);
});

test('turning the claim around settles with everything in place', async ({ page }) => {
  await page.goto(`${SEASON}/prove/mia/sf`);
  await expect(proof(page).first()).toContainText('Dolphins');
  // Turned back mid-flight, it carries on from where it is.
  await page.getByRole('button', { name: 'Prove the opposite' }).click();
  await expect(page).toHaveURL(/\/prove\/sf\/mia$/);
  await page.getByRole('button', { name: 'Prove the opposite' }).click();
  await expect(page).toHaveURL(/\/prove\/mia\/sf$/);
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0);
  await expect(page.locator('[data-chain]')).toHaveCount(1);
  await expect(proof(page).first()).toContainText('Dolphins');
  const [better, worse] = await Promise.all(
    ['Better team', 'Worse team'].map((name) => page.getByLabel(name).boundingBox()),
  );
  expect(better!.y).toBeLessThan(worse!.y);
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`random teams come with a proof (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto(`${SEASON}/prove/mia/sf`);
    await page.getByRole('button', { name: 'Random teams' }).click();
    await expect(page).not.toHaveURL(/\/prove\/mia\/sf$/);
    // The page follows the address a moment later, so this asks until the two agree.
    await expect(async () => {
      const better = await page.getByLabel('Better team').locator('option:checked').textContent();
      const first = (await proof(page).first().textContent())!;
      expect(page.url()).not.toContain('/prove/mia/sf');
      expect(better!.endsWith(first.split(' beat ')[0]!)).toBe(true);
    }).toPass();
  });
}

test('an unbeaten team can’t be proven worse', async ({ page }) => {
  await page.goto('/nfl/2007/prove/mia/ne');
  await expect(page.getByText('Nobody beat the Patriots.')).toBeVisible();
  await expect(proof(page)).toHaveCount(0);
});

test('the proof saves as a picture', async ({ page }) => {
  await page.goto(`${SEASON}/prove/mia/sf`);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save image' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('mia-over-sf-2025.png');
  const png = await readFile(await file.path());
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
});

test('the proof has no axe violations', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'axe runs in Chromium only');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${SEASON}/prove/mia/sf`);
  await expect(proof(page).first()).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
});
