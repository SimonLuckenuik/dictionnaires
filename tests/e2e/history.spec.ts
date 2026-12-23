import { expect, test } from '@playwright/test';
import { file, find, search } from './helpers.ts';

test('goes back and forward between words, in the app and with the browser', async ({ page }) => {
  await page.goto(file('single/dictionnaire-simple.html'));
  const title = page.locator('h2');
  const back = page.getByRole('button', { name: 'Précédent' });
  const forward = page.getByRole('button', { name: 'Suivant' });
  await expect(back).toBeDisabled();
  await find(page, 'maison', 'maison');
  await page.getByRole('button', { name: 'house', exact: true }).first().click();
  await expect(title).toHaveText('house');
  await expect(forward).toBeDisabled();

  await page.getByLabel('Deuxième langue').selectOption('es');
  await find(page, 'gato', 'gato');
  await page.goBack();
  await expect(title).toHaveCount(0);
  await back.click();
  await expect(title).toHaveText('house');
  await expect(page.getByLabel('Deuxième langue')).toHaveValue('en');
  await expect(title).toBeFocused();
  await back.click();
  await expect(title).toHaveText('maison');
  await expect(search(page)).toHaveValue('maison');
  await page.goForward();
  await expect(title).toHaveText('house');
  await back.click();
  await expect(title).toHaveText('maison');
  await back.click();
  await expect(search(page)).toBeFocused();
  await expect(back).toBeDisabled();
});

test('exam editions can erase the words viewed, and the browser never stores them', async ({ page }) => {
  await page.goto(file('exam/dictionnaire-examen-bilingue.html'));
  await find(page, 'maison', 'maison');
  await find(page, 'cheval', 'cheval');
  expect(await page.evaluate(() => JSON.stringify(history.state) + location.href)).not.toContain('cheval');
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await expect(search(page)).toHaveValue('');
  await expect(page.locator('h2')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('h2')).toHaveCount(0);
  await expect(page.getByText(/maison|cheval/)).toHaveCount(0);
});
