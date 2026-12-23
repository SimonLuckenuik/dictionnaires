import { expect, test } from '@playwright/test';
import { file, options, search } from './helpers.ts';

const DEVICES: Record<string, { viewport: { width: number; height: number }; hasTouch?: boolean; isMobile?: boolean }> = {
  'with a mouse': { viewport: { width: 1280, height: 600 } },
  'with a finger': { viewport: { width: 375, height: 600 }, hasTouch: true, isMobile: true },
};

for (const [name, use] of Object.entries(DEVICES))
  test.describe(name, () => {
    test.use(use);
    // Pressing a result used to scroll back to the search box, so that the click missed.
    test('every result opens, even low on the page with a word already open', async ({ page }) => {
      await page.goto(file('folder/dictionnaire.html'));
      await search(page).fill('maison');
      await expect(options(page)).toHaveCount(12);
      for (let i = 0; i < 12; i++) {
        const list = page.getByRole('button', { name: 'Voir la liste' });
        if (await list.isVisible()) await (use.hasTouch ? list.tap() : list.click());
        const option = options(page).nth(i);
        const word = await option.locator('bdi').first().innerText();
        await (use.hasTouch ? option.tap() : option.click());
        await expect(page.locator('h2')).toHaveText(word, { timeout: 5000 });
        await expect(page.getByText(`Résultat ${i + 1} sur 12`)).toBeVisible();
      }
    });
  });
