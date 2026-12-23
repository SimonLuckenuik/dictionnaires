import { expect, test } from '@playwright/test';
import { file, find, options, search } from './helpers.ts';

test('bilingual exam edition translates without definitions', async ({ page }) => {
  await page.goto(file('exam/dictionnaire-examen-bilingue.html'));
  await expect(page.getByText('Édition examen : bilingue, sans définition.')).toBeVisible();
  await find(page, 'elehpant', 'éléphant');
  await expect(page.getByRole('button', { name: 'elephant', exact: true })).toBeVisible();
  await expect(page.locator('article')).not.toContainText(/mammifère|animal|définition/i);
  await expect(page.locator('article details').filter({ hasText: 'sans traduction' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Écouter/ })).toHaveCount(0);
  // The rules are built in: there is no mode to change.
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(page.getByLabel('Langue de l’interface')).toBeVisible();
  await expect(page.getByLabel('Mode', { exact: true })).toHaveCount(0);
});

test('French exam edition defines without translating', async ({ page }) => {
  await page.goto(file('exam/dictionnaire-examen-francais.html'));
  await expect(page.getByText('Édition examen : français seulement, sans traduction.')).toBeVisible();
  await expect(page.getByLabel('Deuxième langue')).toHaveCount(0);
  await find(page, 'elehpant', 'éléphant');
  await expect(page.locator('article')).toContainText(/mammifère/i);
  await expect(page.locator('article')).not.toContainText(/elephant|elefante|traduction/);
  await search(page).fill('school');
  await expect(options(page).filter({ hasText: /^school/ })).toHaveCount(0);
});

for (const name of ['bilingue', 'francais'])
  test(`${name} exam edition blocks connections and saves no search`, async ({ page }) => {
    const requests: string[] = [];
    await page.goto(file(`exam/dictionnaire-examen-${name}.html`));
    page.on('request', (r) => requests.push(r.url()));
    await find(page, 'cheval', 'cheval');
    expect(await page.evaluate(() => fetch('https://example.com').then(() => 'open', () => 'blocked'))).toBe('blocked');
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('cheval');
    await expect(page.locator('a[href^="http"]')).toHaveCount(0);
    await page.reload();
    await expect(search(page)).toHaveValue('');
    expect(requests.filter((r) => r.startsWith('http') && !r.includes('example.com'))).toEqual([]);
  });
