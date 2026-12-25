import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { file, find, WIDE } from './helpers.ts';

const SINGLE = file('single/dictionnaire-simple.html');
const selected = (page: Page) => page.locator('main select').evaluateAll((all) => all.map((s) => (s as HTMLSelectElement).value));
const texts = (lang: string) => JSON.parse(readFileSync(`src/i18n/${lang}.json`, 'utf8')) as Record<string, string>;
async function setInterface(page: Page, from: string, to: string) {
  await page.getByRole('button', { name: texts(from)['settings'], exact: true }).click();
  await page.getByLabel(texts(from)['ui.language']!).selectOption(to);
  await expect(page.locator('html')).toHaveAttribute('lang', to);
  await page.keyboard.press('Escape');
}

test('the dictionaries follow the interface language until the user chooses them', async ({ page }) => {
  await page.goto(SINGLE);
  expect(await selected(page)).toEqual(['fr', 'en']);
  await expect(page.locator('footer')).not.toContainText('non révisée');
  await setInterface(page, 'fr', 'vi');
  expect(await selected(page)).toEqual(['fr', 'vi']);
  await expect(page.locator('footer')).toContainText(`· ${texts('vi')['ui.unreviewed']}`);
  await setInterface(page, 'vi', 'fr');
  expect(await selected(page)).toEqual(['fr', 'vi']);
  await page.getByLabel('Deuxième langue').selectOption('es');
  await setInterface(page, 'fr', 'ru');
  expect(await selected(page)).toEqual(['fr', 'es']);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  expect(await selected(page)).toEqual(['fr', 'es']);
});

test('a choice made before this version is kept', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('dictionary-preferences', JSON.stringify({ ui: 'fr', first: 'fr', second: 'ar' })));
  await page.goto(SINGLE);
  await setInterface(page, 'fr', 'uk');
  expect(await selected(page)).toEqual(['fr', 'ar']);
});

for (const [locale, ui] of [['fa-AF', 'prs'], ['zh-TW', 'zh']] as const)
  test.describe(`on a device in ${locale}`, () => {
    test.use({ locale });
    test(`the first visit is in ${ui}`, async ({ page }) => {
      await page.goto(SINGLE);
      await expect(page.locator('html')).toHaveAttribute('lang', ui);
      expect(await selected(page)).toEqual(['fr', ui]);
      await find(page, 'maison', 'maison');
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
    });
    test(`the exam editions stay in a reviewed language, ${locale}`, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem('dictionary-preferences', JSON.stringify({ ui: l, first: 'fr', second: l })), ui);
      await page.goto(file('exam/dictionnaire-examen-bilingue.html'));
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
      expect(await selected(page)).toEqual(['fr', 'en']);
      await find(page, 'maison', 'maison');
      await expect(page.locator('main select').first().locator('option')).toHaveCount(4);
    });
  });

test('the exam editions do not contain unreviewed translations', () => {
  for (const name of ['bilingue', 'francais']) {
    const html = readFileSync(`dist/exam/dictionnaire-examen-${name}.html`, 'utf8');
    for (const lang of ['prs', 'zh', 'pt', 'ru', 'fa', 'ro', 'uk', 'vi']) expect(html.includes(texts(lang)['ui.unreviewed']!), `${name} ${lang}`).toBe(false);
  }
});

for (const [width, size] of [[320, 200], [375, 100]] as const)
  test(`every interface language fits at ${width} px with ${size}% text`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const ui of ['prs', 'zh', 'pt', 'ru', 'fa', 'ro', 'uk', 'vi']) {
      await page.goto('about:blank');
      await page.addInitScript((p) => localStorage.setItem('dictionary-preferences', JSON.stringify(p)), { ui, size, first: 'fr', second: ui, picked: true });
      await page.goto(SINGLE);
      await page.addStyleTag({ content: WIDE });
      await find(page, 'maison', 'maison');
      await page.getByRole('button', { name: texts(ui)['settings'], exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      const outside = await page.evaluate(() =>
        [...document.querySelectorAll('body *')]
          .filter((e) => e.getClientRects().length && !e.closest('.sr-only, svg'))
          .filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; })
          .map((e) => `${e.tagName} ${(e.textContent ?? '').slice(0, 30)}`));
      expect(outside, ui).toEqual([]);
    }
  });
