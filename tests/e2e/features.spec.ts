import { expect, test, type Page } from '@playwright/test';
import { file, find, options, search } from './helpers.ts';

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
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Sombre' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Sombre' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Texte plus grand' }).click();
  await page.getByRole('button', { name: 'Texte plus grand' }).click();
  await page.getByLabel('Police').selectOption('wide');
  await page.getByLabel('Espacer les lettres').check();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Réglages' })).toBeFocused();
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

test('starts with the colours that suit the device, then keeps the user\'s choice', async ({ page }) => {
  const shown = page.locator('html');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(file('single/dictionnaire-simple.html'));
  await expect(shown).toHaveAttribute('data-theme', 'dark');
  await button('Réglages').click();
  await expect(button('Sombre')).toHaveAttribute('aria-pressed', 'true');
  await expect(button('Auto')).toHaveCount(0);
  await page.emulateMedia({ colorScheme: 'light', contrast: 'more' });
  await expect(shown).toHaveAttribute('data-theme', 'contrast');
  await page.emulateMedia({ colorScheme: 'light', contrast: null });
  await expect(shown).toHaveAttribute('data-theme', 'light');

  await button('Contraste').click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expect(shown).toHaveAttribute('data-theme', 'contrast');
});

test('practises with the exam rules, then returns to normal', async ({ page }) => {
  await open(page, { second: 'prs' });
  const setMode = async (mode: string) => {
    await page.getByRole('button', { name: 'Réglages' }).click();
    await page.getByLabel('Mode', { exact: true }).selectOption(mode);
    await page.keyboard.press('Escape');
  };
  const article = page.locator('article');
  await find(page, 'éléphant', 'éléphant');
  await setMode('bilingual');
  await expect(page.getByText('Entraînement à l’examen : bilingue')).toBeVisible();
  await expect(page.getByText('il faut utiliser l’édition examen')).toBeVisible();
  await expect(article).toHaveCount(0);
  await expect(page.locator('option[value=prs]')).toHaveCount(0);
  await find(page, 'éléphant', 'éléphant');
  await expect(article.getByRole('button', { name: 'elephant', exact: true })).toBeVisible();
  await expect(article).not.toContainText(/mammifère|sens|définition/i);

  await setMode('french');
  await expect(page.getByLabel('Deuxième langue')).toHaveCount(0);
  await find(page, 'éléphant', 'éléphant');
  await expect(article).toContainText(/mammifère/i);
  await expect(article).not.toContainText('elephant');
  await search(page).fill('Toulouse');
  await expect(options(page).filter({ hasText: /^Toulouse/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Revenir au mode normal' }).click();
  await expect(page.getByLabel('Deuxième langue')).toHaveValue('prs');
});
