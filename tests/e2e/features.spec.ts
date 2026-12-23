import { expect, test, type Page } from '@playwright/test';
import { file, find } from './helpers.ts';

const open = async (page: Page, prefs: object) => {
  await page.addInitScript((p) => localStorage.setItem('dictionary-preferences', JSON.stringify(p)), prefs);
  await page.goto(file('single/dictionnaire-simple.html'));
};

test('shows Quebec usage, source and licence', async ({ page }) => {
  await open(page, {});
  await find(page, 'dépanneur', 'dépanneur');
  await expect(page.locator('article').getByText('Québec', { exact: true }).first()).toBeAttached();
  await expect(page.locator('footer')).toContainText(/Dictionnaire · Version \d+\.\d+\.\d+.*Wiktionnaire.*CC BY-SA 4\.0/);
});

test('simple display shows only the essentials', async ({ page }) => {
  await open(page, { simple: true });
  await find(page, 'maison', 'maison');
  await expect(page.locator('article')).not.toContainText('[me.zɔ̃]');
  await expect(page.getByText('Autres sens, sans traduction')).toHaveCount(0);
});

test('reading settings apply, without breaking Arabic letters', async ({ page }) => {
  await open(page, { ui: 'fr', second: 'ar' });
  await page.getByRole('button', { name: 'Texte plus grand' }).click();
  await page.getByRole('button', { name: 'Texte plus grand' }).click();
  await page.getByRole('button', { name: 'Sombre' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Sombre' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByLabel('Police').selectOption('wide');
  await page.getByLabel('Espacer les lettres').check();
  await page.getByRole('button', { name: 'Fermer' }).click();
  await find(page, 'livre', 'livre');
  const style = (s: string, p: 'fontFamily' | 'letterSpacing' | 'fontSize') => page.locator(s).first().evaluate((e, k) => getComputedStyle(e)[k], p);
  expect(await style('html', 'fontSize')).toBe('24px');
  expect(await style('body', 'fontFamily')).toContain('Verdana');
  expect(parseFloat(await style('h2 bdi', 'letterSpacing'))).toBeGreaterThan(0);
  expect(parseFloat(await style('article bdi[lang=ar]', 'letterSpacing')) || 0).toBe(0);
});

test('reads words aloud with a voice installed on the device', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = ((window as unknown as { spoken: string[] }).spoken = []);
    speechSynthesis.getVoices = () => [{ lang: 'fr-CA', localService: true, name: 'x', default: true, voiceURI: 'x' }];
    window.SpeechSynthesisUtterance = class { text: string; constructor(text: string) { this.text = text; } } as never;
    speechSynthesis.speak = (u) => void spoken.push(u.text);
  });
  await open(page, {});
  await find(page, 'maison', 'maison');
  await page.getByRole('button', { name: 'Écouter « maison »' }).click();
  expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toEqual(['maison']);
});
