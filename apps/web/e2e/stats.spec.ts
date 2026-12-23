import AxeBuilder from '@axe-core/playwright';
import { expect, openRing, test } from './fixtures';

test('the season page leads to the all-time stats, and a ring leads to its season', async ({
  page,
}) => {
  await openRing(page);
  await page.getByRole('link', { name: 'All-time stats' }).click();
  await expect(page).toHaveURL(/\/nfl\/stats$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    /closed in \d+ of \d+ NFL seasons, usually around week \d+/,
  );
  await page.getByRole('link', { name: /^’25 season: closed Week 8, when the Jets beat/ }).click();
  await expect(page).toHaveURL(/\/nfl\/2025\/week-8$/);
});

test('a season that never closed says who held it open', async ({ page }) => {
  await page.goto('/nfl/stats');
  const row = page.getByRole('row').filter({ hasText: '2007' });
  await expect(row).toContainText('Never');
  await expect(row).toContainText('Patriots');
});

test('the all-time stats show who has closed the circle, and the least likely closings', async ({
  page,
}) => {
  await page.goto('/nfl/stats');
  await expect(
    page.getByRole('heading', { name: /^\d+ of 32 teams have closed the circle$/ }),
  ).toBeVisible();
  const jets = page.getByRole('listitem').filter({ hasText: /^NYJJets/ });
  await jets.getByRole('link', { name: '2020' }).click();
  await expect(page).toHaveURL(/\/nfl\/2020\/week-15$/);
  await page.goto('/nfl/stats');
  const shots = page.getByRole('list').filter({ hasText: /^\d+%/ });
  await expect(shots.getByRole('listitem').first()).toContainText('Colts beat Titans');
});

test('a past week gives the odds as they stood', async ({ page }) => {
  await openRing(page, '/nfl/2025/week-7');
  await expect(page.getByText(/\d+% chance to close in Week 8\./)).toBeVisible();
});

test('each league has its own stats', async ({ page }) => {
  await page.goto('/nfl/stats');
  await page.getByRole('link', { name: 'PLL' }).click();
  await expect(page).toHaveURL(/\/pll\/stats$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('PLL seasons');
});

test('NBA stats lead to the season the Warriors held open', async ({ page }) => {
  await page.goto('/nba/stats');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('NBA seasons');
  await expect(page.getByRole('heading', { name: 'It usually closes again' })).toBeVisible();
  await page
    .getByRole('table', { name: 'Every season' })
    .getByRole('link', { name: '2015-16' })
    .click();
  await expect(page).toHaveURL(/\/nba\/2015-16\/week-7$/);
  await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'ready');
  await expect(page.getByText('Closed Week 7.')).toBeVisible();
});

test('a season its schedule kept open says so', async ({ page }) => {
  await page.goto('/nhl/stats');
  await expect(
    page.getByRole('heading', { name: 'Only the schedule has stopped it' }),
  ).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: '2020-21' });
  await expect(row).toContainText('4 groups that never played each other');
});

test('leagues without live results open on their latest season', async ({ page }) => {
  const polled: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/latest.json')) polled.push(r.url());
  });
  for (const league of ['mlb', 'wll']) {
    await page.goto(`/${league}`);
    await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'ready');
  }
  expect(polled).toEqual([]);
});

test('stats that fail to load can be retried', async ({ page, consoleErrors }) => {
  let down = true;
  await page.route('**/history.json', (route) => (down ? route.abort() : route.continue()));
  await page.goto('/nfl/stats');
  await expect(page.getByText('Could not load season data.')).toBeVisible();
  down = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('NFL seasons');
  consoleErrors.length = 0; // The failed request itself is logged.
});

for (const league of ['nfl', 'nba', 'mlb', 'wll']) {
  test(`the ${league} all-time stats fit the screen and have no axe violations`, async ({
    page,
    browserName,
  }) => {
    await page.goto(`/${league}/stats`);
    await expect(page.getByRole('table', { name: 'Every season' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    test.skip(browserName !== 'chromium', 'axe runs in Chromium only');
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
  });
}
