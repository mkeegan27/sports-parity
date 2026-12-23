import AxeBuilder from '@axe-core/playwright';
import { expect, openRing, test } from './fixtures';

test('"What is this?" explains the idea and links to the write-up and the code', async ({
  page,
  browserName,
}) => {
  await openRing(page);
  await page.getByRole('button', { name: 'What is this?' }).click();
  const about = page.getByRole('dialog', { name: 'Everybody beats somebody' });
  await expect(about.getByRole('link', { name: 'How I built it' })).toHaveAttribute(
    'href',
    /mikekeegan\.com\/work\/sports-parity/,
  );
  await expect(about.getByRole('link', { name: 'Code on GitHub' })).toBeVisible();
  if (browserName === 'chromium') {
    const { violations } = await new AxeBuilder({ page }).include('dialog[open]').analyze();
    expect(violations).toEqual([]);
  }
  await page.keyboard.press('Escape');
  await expect(about).toBeHidden();
});
