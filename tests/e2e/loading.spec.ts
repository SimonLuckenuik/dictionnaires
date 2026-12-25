import { expect, test } from '@playwright/test';
import { options, search, serve } from './helpers.ts';

test('loading is shown in the footer and moves nothing', async ({ page }) => {
  const server = await serve('dist/pwa');
  try {
    let go = () => {};
    const wait = new Promise<void>((r) => (go = r));
    await page.route('**/data/en.js*', async (route) => {
      await wait;
      await route.continue();
    });
    await page.goto(server.url, { waitUntil: 'domcontentloaded' });
    const message = page.getByText('Chargement du dictionnaire');
    await expect(page.locator('footer').filter({ has: message })).toBeVisible();
    await expect(page.locator('main').filter({ has: message })).toHaveCount(0);
    const top = (await search(page).boundingBox())!.y;

    await search(page).fill('maison');
    await expect(page.locator('main').filter({ has: message })).toBeVisible();
    await expect(page.getByText('Aucun mot trouvé')).toHaveCount(0);
    go();
    await expect(options(page).first()).toContainText('maison');
    await expect(message).toHaveCount(0);
    expect((await search(page).boundingBox())!.y).toBe(top);
  } finally {
    server.close();
  }
});
