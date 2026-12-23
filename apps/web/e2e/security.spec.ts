import { expect, SEASON, test } from './fixtures';

// Not every browser reports a blocked request as a console error, so this listens for the
// violation events themselves.
test('the page and the ring load without breaking the content security policy', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __violations: string[] };
    w.__violations = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      w.__violations.push(`${e.effectiveDirective} ${e.blockedURI}`);
    });
  });
  // One visit, not two: leaving a page mid-load cancels its requests, and Firefox and WebKit
  // report those as console errors.
  const response = await page.goto(SEASON);
  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(page.locator('[data-ring]')).toHaveAttribute('data-ring', 'ready');
  await expect(page.locator('section[data-tone]')).toBeVisible();
  const violations = await page.evaluate(
    () => (window as unknown as { __violations: string[] }).__violations,
  );
  expect(violations).toEqual([]);
});
