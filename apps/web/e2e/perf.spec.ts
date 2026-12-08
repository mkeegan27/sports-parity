import { expect, openRing, test } from './fixtures';

// Layout-shift entries are Chromium-only.
test.skip(({ browserName }) => browserName !== 'chromium', 'layout shift is measured in Chromium');

test('nothing shifts while the page, the data and the ring load', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as {
        value: number;
        hadRecentInput: boolean;
      }[]) {
        if (!e.hadRecentInput) w.__cls += e.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await openRing(page);
  // Give late fonts and the first frames a moment to land.
  await page.waitForTimeout(1000);
  const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
  expect(cls).toBeLessThan(0.05);
});
