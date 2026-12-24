import { expect, test } from '@playwright/test';
import { file, find, options, search } from './helpers.ts';

const SCHOOL: Record<string, string> = { zh: '学校', pt: 'escola', ru: 'школа', fa: 'مدرسه', ro: 'școală', uk: 'школа', vi: 'trường' };

for (const [lang, word] of Object.entries(SCHOOL))
  test(`${lang}: translates from French, and says that it is not reviewed`, async ({ page }) => {
    await page.goto(file('single/dictionnaire-simple.html'));
    await page.getByLabel('Deuxième langue').selectOption(lang);
    await expect(page.getByRole('note')).toContainText('pas encore été vérifié');
    await find(page, 'école', 'école');
    const translation = page.locator('article li button bdi').getByText(word, { exact: true }).first();
    await expect(translation).toBeVisible();
    await expect(translation).toHaveAttribute('lang', lang);
    await expect(translation).toHaveAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
  });

test('everyday words missing from the source are added', async ({ page }) => {
  await page.goto(file('single/dictionnaire-simple.html'));
  await page.getByLabel('Deuxième langue').selectOption('vi');
  await find(page, 'professeur', 'professeur');
  await expect(page.locator('article').getByRole('button', { name: 'giáo viên', exact: true })).toBeVisible();
});

test('Chinese is found by pinyin and by traditional characters', async ({ page }) => {
  await page.goto(file('single/dictionnaire-simple.html'));
  await page.getByLabel('Deuxième langue').selectOption('zh');
  for (const typed of ['xuexiao', 'xué xiào', '學校']) {
    await search(page).fill(typed);
    await expect(options(page).first()).toContainText('学校');
  }
  await options(page).first().click();
  await expect(page.locator('article').getByRole('button', { name: 'école', exact: true }).first()).toBeVisible();
});
