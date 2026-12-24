import { expect, test } from '@playwright/test';
import { file, find, options, search } from './helpers.ts';

test('Dari: uses Afghan words, right to left, and says that it is not reviewed', async ({ page }) => {
  await page.goto(file('single/dictionnaire-simple.html'));
  await expect(page.getByRole('note')).toHaveCount(0);
  await page.getByLabel('Deuxième langue').selectOption('prs');
  await expect(page.getByRole('note')).toContainText('pas encore été vérifié');
  await find(page, 'hôpital', 'hôpital');
  const translation = page.locator('article li button bdi').first();
  await expect(translation).toHaveText('شفاخانه');
  await expect(translation).toHaveAttribute('lang', 'prs');
  await expect(translation).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('article')).not.toContainText('بیمارستان');

  await find(page, 'école', 'école');
  await expect(page.locator('article li button bdi').first()).toHaveText('مکتب');

  // Afghan names come before the Iranian ones, and hand-written words stay first.
  await find(page, 'janvier', 'janvier');
  await expect(page.locator('article li button bdi').first()).toHaveText('جنوری');
  await find(page, 'téléphone', 'téléphone');
  await expect(page.locator('article li button bdi').first()).toHaveText('تلفون');

  // Typed with the Arabic keyboard's letters, and with a spelling mistake.
  await search(page).fill('كتابجه');
  await options(page).filter({ hasText: 'کتابچه' }).first().click();
  await expect(page.locator('article').getByRole('button', { name: 'cahier', exact: true })).toBeVisible();
});

test('the exam edition leaves out languages that are not reviewed', async ({ page }) => {
  await page.goto(file('exam/dictionnaire-examen-bilingue.html'));
  await expect(page.getByLabel('Deuxième langue').locator('option')).toHaveCount(4);
  await expect(page.locator('option[value=prs]')).toHaveCount(0);
});
