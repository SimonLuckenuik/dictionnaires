import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { file, find, options, search } from './helpers.ts';

const PAGE = file('single/dictionnaire-simple.html');

async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const theme of ['light', 'dark', 'contrast'])
  test(`no automatic accessibility problems, ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('dictionary-preferences', JSON.stringify({ theme: t })), theme);
    await page.goto(PAGE);
    await check(page);
    await search(page).fill('chaval');
    await expect(options(page).first()).toBeVisible();
    await check(page);
    await find(page, 'maison', 'maison');
    await check(page);
    await page.getByRole('button', { name: 'Réglages' }).click();
    await check(page);
  });

test('Arabic interface is mirrored and accessible', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('dictionary-preferences', JSON.stringify({ ui: 'ar', second: 'ar' })));
  await page.goto(PAGE);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await search(page).fill('كتاب');
  await expect(options(page).first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('article').getByRole('button', { name: 'livre', exact: true }).first()).toBeVisible();
  await check(page);
});

for (const path of ['exam/dictionnaire-examen-bilingue.html', 'exam/dictionnaire-examen-francais.html'])
  test(`${path} is accessible`, async ({ page }) => {
    await page.goto(file(path));
    await find(page, 'maison', 'maison');
    await check(page);
  });

test('works with the keyboard alone', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByText('Chargement')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Aller à la recherche' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(search(page)).toBeFocused();
  await page.keyboard.type('elefan');
  await expect(page.getByRole('status').filter({ hasText: 'Mots' })).toContainText('Voulais-tu dire « éléphant »');
  await page.keyboard.press('Enter');
  await expect(page.locator('h2')).toHaveText('éléphant');
  await expect(page.locator('h2')).toBeFocused();
});

test('no sideways scrolling at 320 px (400% zoom) or with 200% text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(PAGE);
  await find(page, 'maison', 'maison');
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await page.setViewportSize({ width: 640, height: 900 });
  expect(await overflow()).toBeLessThanOrEqual(0);
});
