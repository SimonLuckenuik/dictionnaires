import { expect, test, type Page } from '@playwright/test';
import { file, find, options, search } from './helpers.ts';

const open = async (page: Page, width: number, size: number, path = 'single/dictionnaire-simple.html', font = 'default') => {
  await page.setViewportSize({ width, height: 800 });
  await page.addInitScript((p) => localStorage.setItem('dictionary-preferences', JSON.stringify(p)), { size, font });
  await page.goto(file(path));
};

/** Elements that stick out of the screen sideways. */
const outside = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((e) => e.getClientRects().length && !e.closest('.sr-only, svg'))
      .filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; })
      .map((e) => `${e.tagName} ${(e.textContent ?? '').slice(0, 30)}`),
  );

for (const width of [320, 375, 768, 1280])
  for (const [size, font] of [[100, 'default'], [200, 'default'], [200, 'wide']] as const)
    test(`everything fits at ${width} px with ${size}% text, ${font} font`, async ({ page }) => {
      await open(page, width, size, undefined, font);
      await search(page).fill('gouvernemen');
      await expect(options(page).first()).toBeVisible();
      expect(await outside(page)).toEqual([]);
      await find(page, 'développement', 'développement');
      expect(await outside(page)).toEqual([]);
      await page.getByRole('button', { name: 'Réglages' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await outside(page)).toEqual([]);
      await page.keyboard.press('Escape');
      await page.locator('article li button').first().click();
      await expect(page.getByRole('button', { name: /^Retour à/ })).toBeVisible();
      expect(await outside(page)).toEqual([]);
    });

test('on a phone, the word takes the full width and the list folds', async ({ page }) => {
  await open(page, 375, 100);
  await find(page, 'maison', 'maison');
  expect((await page.locator('article').boundingBox())!.width).toBe(375);
  await expect(page.locator('h2')).toBeInViewport();
  await expect(options(page).first()).toBeHidden();
  await page.getByRole('button', { name: 'Voir la liste' }).click();
  await expect(options(page).first()).toBeVisible();
  await expect(search(page)).toBeFocused();
});

test('side by side only when there is room for the chosen text size', async ({ page }) => {
  const beside = async () => (await page.locator('article').boundingBox())!.x > (await search(page).boundingBox())!.x + 100;
  await open(page, 1100, 100);
  await find(page, 'maison', 'maison');
  expect(await beside()).toBe(true);
  await expect(options(page).first()).toBeVisible();
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  expect(await beside()).toBe(false);
});

test('exam editions fit on a phone with large text', async ({ page }) => {
  await open(page, 375, 200, 'exam/dictionnaire-examen-bilingue.html');
  await find(page, 'maison', 'maison');
  expect(await outside(page)).toEqual([]);
});
