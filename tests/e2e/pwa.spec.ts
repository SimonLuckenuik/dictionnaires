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
    const versions = () => page.evaluate(() => caches.keys());
    const active = () => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => (r!.waiting || r!.installing ? 'updating' : r!.active!.state)));
    await expect.poll(async () => (await versions()).length + (await active()), { timeout: 60_000 }).toBe('2activated');

    // The open page goes on undisturbed, even with definitions it had not read yet and no connection.
    const hide = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    await hide(false);
    await expect(search(page)).toHaveValue('mais');
    await context.setOffline(true);
    await find(page, 'zoologie', 'zoologie');
    await expect(page.getByRole('button', { name: 'zoology', exact: true }).first()).toBeVisible();
    await context.setOffline(false);

    // The next opening uses the new version and removes the old one.
    await page.reload();
    await expect.poll(versions, { timeout: 30_000 }).toEqual(['next']);

    // An app that is never closed reloads when hidden with nothing open.
    writeFileSync(`${next}/sw.js`, readFileSync(`${next}/sw.js`, 'utf8').replace("VERSION = 'next'", "VERSION = 'later'"));
    await expect(page.getByText('Chargement du dictionnaire')).toHaveCount(0);
    const loaded = page.waitForEvent('load');
    await hide(true);
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()));
    await loaded;
    await expect.poll(() => versions().catch(() => []), { timeout: 30_000 }).toEqual(['later']);

    await context.setOffline(true);
    await page.reload();
    await find(page, 'chien', 'chien');
    expect(await page.evaluate(() => caches.keys())).toEqual(['later']);
  } finally {
    server.close();
  }
});
