import { expect, test } from '@playwright/test';
import { copyFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { file, find, options, search } from './helpers.ts';

for (const path of ['folder/dictionnaire.html', 'single/dictionnaire-simple.html'])
  test(`${path} works from file://, with typos and several languages`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(file(path));
    await find(page, 'elehpant', 'éléphant');
    await expect(page.getByRole('button', { name: 'elephant', exact: true })).toBeVisible();
    await expect(page.locator('article')).toContainText('nom, masculin');

    await page.getByLabel('Première langue').selectOption('es');
    await page.getByLabel('Deuxième langue').selectOption('ar');
    await find(page, 'abogado', 'abogado');
    await expect(page.locator('article')).toContainText('Traduction indirecte, par le français : avocat');
    await expect(page.locator('article li button bdi').first()).toHaveAttribute('dir', 'rtl');
    expect(errors).toEqual([]);
  });

test('explains what to do when the data folder is missing', async ({ page }, info) => {
  mkdirSync(info.outputDir, { recursive: true });
  copyFileSync('dist/folder/dictionnaire.html', info.outputPath('alone.html'));
  await page.goto(pathToFileURL(info.outputPath('alone.html')).href);
  await expect(page.getByRole('alert')).toContainText('Copie tout le dossier');
});

test('remembers preferences but not searches', async ({ page }) => {
  await page.goto(file('folder/dictionnaire.html'));
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByLabel('Langue de l’interface').selectOption('en');
  await page.keyboard.press('Escape');
  await find(page, 'cheval', 'cheval');
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(stored).not.toContain('cheval');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dictionary');
  await expect(search(page)).toHaveValue('');
  await expect(options(page)).toHaveCount(0);
});
