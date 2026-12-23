import { expect, test } from '@playwright/test';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { find, search, serve } from './helpers.ts';

test.setTimeout(120_000);
test('PWA works offline, then updates itself without interrupting', async ({ page, context }, info) => {
  const server = await serve('dist/pwa');
  try {
    await page.goto(server.url);
    // Usable while the rest downloads, then ready for offline use after a single visit.
    await find(page, 'chien', 'chien');
    await expect(page.getByText('Prêt à utiliser hors connexion')).toBeVisible({ timeout: 60_000 });

    await context.setOffline(true);
    await page.reload();
    await find(page, 'farmasi', 'pharmacie');
    await expect(page.getByRole('button', { name: 'pharmacy', exact: true }).first()).toBeVisible();
    await page.getByLabel('Deuxième langue').selectOption('ar');
    await expect(page.getByRole('alert')).toContainText('Connecte-toi à Internet');
    await page.getByLabel('Deuxième langue').selectOption('en');
    await context.setOffline(false);

    // Publish a new version with different packs.
    const next = info.outputPath('next');
    cpSync('dist/pwa', next, { recursive: true });
    rmSync(`${next}/data`, { recursive: true });
    cpSync('packs/core', `${next}/data`, { recursive: true });
    const build = /"build":"(\w+)"/.exec(readFileSync('packs/core/index.js', 'utf8'))![1]!;
    writeFileSync(`${next}/sw.js`, readFileSync('dist/pwa/sw.js', 'utf8').replace(/VERSION = '\w+'/, "VERSION = 'next'").replace(/PACK_VERSION = '\w+'/, `PACK_VERSION = '${build}'`).replace(/PACKS = \{.*\};/, 'PACKS = {"fr":["fr","fr-forms","fr-0","fr-1"],"en":["en"]};'));
    server.setRoot(next);
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()));
    await search(page).fill('mais');
    const waiting = () => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r!.waiting));
    await expect.poll(waiting, { timeout: 60_000 }).toBe(true);

    // Never while a student is searching, even if they look at another window for a moment.
    const hide = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    await hide(false);
    expect(await waiting()).toBe(true);
    await expect(search(page)).toHaveValue('mais');

    // Silently at the next opening.
    await page.reload();
    await expect.poll(() => page.evaluate(() => caches.keys()).catch(() => []), { timeout: 60_000 }).toEqual(['next']);

    await context.setOffline(true);
    await page.reload();
    await find(page, 'chien', 'chien');
    expect(await page.evaluate(() => caches.keys())).toEqual(['next']);
  } finally {
    server.close();
  }
});
