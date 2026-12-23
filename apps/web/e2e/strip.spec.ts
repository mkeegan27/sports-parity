import { expect, openRing, SEASON, test } from './fixtures';

const WEEKS = 18;

test('clicking the season strip goes to the week under the pointer', async ({ page }) => {
  await openRing(page);
  const strip = page.getByRole('slider', { name: 'Week' });
  // Clicked by position: locator.click() first waits out many frames, and a frame takes a tenth
  // of a second or more where there's no GPU. The strip stays put, so one measurement will do.
  const box = (await strip.boundingBox())!;
  for (const week of [3, 12, 1, WEEKS]) {
    await page.mouse.click(box.x + (box.width * (week - 0.5)) / WEEKS, box.y + box.height / 2);
    await expect(strip).toHaveValue(String(week - 1));
    await expect(page).toHaveURL(new RegExp(`/week-${week}$`));
  }
});

test('the arrow keys step the strip, and it says how far away the circle is', async ({ page }) => {
  await openRing(page, `${SEASON}/week-1`);
  const strip = page.getByRole('slider', { name: 'Week' });
  await expect(strip).toHaveAttribute('aria-valuetext', /^Week 1, \d+ games away$/);
  await strip.press('ArrowRight');
  await expect(strip).toHaveAttribute('aria-valuetext', /^Week 2, \d+ games away$/);
  await strip.press('End');
  await expect(strip).toHaveAttribute('aria-valuetext', 'Week 18, Closed');
});
