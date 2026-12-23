import { expect, test } from '@playwright/test';
import { file, find, options, search } from './helpers.ts';

test('returns to the word whose translation was followed', async ({ page }) => {
  await page.goto(file('single/dictionnaire-simple.html'));
  const title = page.locator('h2');
  const back = page.getByRole('button', { name: /^Retour à/ });
  await find(page, 'maison', 'maison');
  await expect(back).toHaveCount(0);

  await page.getByRole('button', { name: 'house', exact: true }).first().click();
  await expect(title).toHaveText('house');
  await expect(back).toHaveText('Retour à « maison »');
  await expect(page.getByRole('navigation', { name: 'Parcourir les mots trouvés' })).toHaveCount(0);
  await back.click();
  await expect(title).toHaveText('maison');
  await expect(title).toBeFocused();
  await expect(back).toHaveCount(0);

  // The browser's own buttons work both ways, across a change of language too.
  await page.goForward();
  await expect(title).toHaveText('house');
  await page.getByLabel('Deuxième langue').selectOption('es');
  await find(page, 'gato', 'gato');
  await expect(back).toHaveCount(0);
  await page.goBack();
  await expect(title).toHaveCount(0);
  await page.goBack();
  await expect(title).toHaveText('house');
  await expect(page.getByLabel('Deuxième langue')).toHaveValue('en');
  await expect(back).toHaveText('Retour à « maison »');
});

test('browses the results, naming the neighbours, without adding steps to the way back', async ({ page }) => {
  await page.goto(file('single/dictionnaire-simple.html'));
  const title = page.locator('h2');
  await find(page, 'chien', 'chien');
  await search(page).fill('maison');
  await expect(options(page).first()).toContainText('maison');
  const words = (await options(page).locator('bdi:first-child').allInnerTexts()).map((w) => w.trim());
  await options(page).first().click();
  await expect(title).toHaveText(words[0]!);

  const bar = page.getByRole('navigation', { name: 'Parcourir les mots trouvés' });
  const before = bar.getByRole('button', { name: /^Résultat précédent/ });
  const after = bar.getByRole('button', { name: /^Résultat suivant/ });
  await expect(bar).toContainText(`Résultat 1 sur ${words.length}`);
  await expect(before).toHaveCount(0);
  await expect(after).toHaveAccessibleName(`Résultat suivant : ${words[1]}`);

  // With the keyboard, focus stays on the button, and moves to the other one at the end.
  await after.focus();
  for (let i = 1; i < words.length; i++) {
    await page.keyboard.press('Enter');
    await expect(title).toHaveText(words[i]!);
    await expect(bar).toContainText(`Résultat ${i + 1} sur ${words.length}`);
  }
  await expect(after).toHaveCount(0);
  await expect(before).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(title).toHaveText(words.at(-2)!);
  await expect(after).toBeVisible();

  await page.goBack();
  await expect(title).toHaveText('chien');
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
