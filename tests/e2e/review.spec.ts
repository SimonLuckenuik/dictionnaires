import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { serve, WIDE } from './helpers.ts';

const API = 'reponses';
const ADDRESS = '**/valider/reponses';
let server: Awaited<ReturnType<typeof serve>>;
test.beforeAll(async () => { server = await serve('dist/pwa'); });
test.afterAll(() => server.close());

const card = (page: Page) => page.locator('[data-card]').last();
const word = async (page: Page) => (await page.locator('[aria-live=polite]').innerText()).trim();
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

async function open(page: Page, hash = '', api = '') {
  await page.route('**/valider/index.html', (route) => route.fulfill({ contentType: 'text/html', body: readFileSync('dist/pwa/valider/index.html', 'utf8').replace(/data-api="[^"]*"/, `data-api="${api}"`) }));
  await page.goto(`${server.url}valider/index.html${hash}`);
}
/** Waits for the next word: quick repeated answers are ignored on purpose. */
async function answer(page: Page, act: () => Promise<void>) {
  const before = await word(page);
  await page.waitForTimeout(360);
  await act();
  await expect.poll(() => word(page)).not.toBe(before);
}
async function check(page: Page) {
  await expect(page.locator('[data-card]')).toHaveCount(await page.locator('[data-card]').count() ? 1 : 0);
  await page.waitForTimeout(600);
  // The marks of a moving card fade in and out; the buttons below say the same.
  const { violations } = await new AxeBuilder({ page }).exclude('[data-stamp]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.failureSummary}`).join(', ')}`)).toEqual([]);
}

test('lists every dictionary to review and starts with doubtful words', async ({ page }) => {
  await open(page);
  const index = JSON.parse(readFileSync('dist/pwa/valider/data/index.json', 'utf8')) as { lang: string }[];
  await expect(page.locator('main li')).toHaveCount(index.length);
  expect(index.map((l) => l.lang)).toContain('prs');
  await check(page);
  await page.getByRole('link', { name: /دری/ }).click();
  await expect(card(page)).toBeVisible();
  await check(page);
  const doubtful = readFileSync('data-overrides/prs.txt', 'utf8').split('\n').filter((l) => l.startsWith('??')).map((l) => l.slice(2).split('|')[0]);
  expect(doubtful).toContain(await page.locator('[aria-live=polite] bdi').first().innerText());
});

test('answers are sent once, a slip can be undone and progress is kept', async ({ page }) => {
  const sent: any[] = [];
  await page.route(ADDRESS, async (route) => {
    sent.push(...route.request().postDataJSON().answers);
    await route.fulfill({ json: { ok: true } });
  });
  await open(page, '#prs', API);
  await expect(page.getByText('Mode essai')).toHaveCount(0);
  await answer(page, () => press(page, 'Juste'));
  await expect(page.getByText('Tuiles : 1 sur 36')).toBeVisible();
  await answer(page, () => press(page, 'Je ne sais pas'));
  await expect(page.getByText('Tuiles : 1 sur 36')).toBeVisible();
  const slip = await word(page);
  await answer(page, () => press(page, 'Juste'));
  await answer(page, () => press(page, 'Annuler'));
  expect(await word(page)).toBe(slip);
  await answer(page, async () => {
    await press(page, 'À corriger');
    await check(page);
    await page.getByLabel('La bonne traduction').fill('کتاب');
    await page.keyboard.press('Enter');
  });
  await expect(page.getByRole('button', { name: 'Juste' })).toBeFocused();
  await expect.poll(() => sent.length, { timeout: 10_000 }).toBe(3);
  expect(sent.map((a) => a.verdict)).toEqual(['ok', 'skip', 'fix']);
  expect(sent[2]).toMatchObject({ lang: 'prs', suggestion: 'کتاب' });
  await page.reload();
  await expect(page.getByText('Tuiles : 2 sur 36')).toBeVisible();
});

test('answers wait on the device until the server confirms them', async ({ page }) => {
  let works = false;
  let received = 0;
  await page.route(ADDRESS, async (route) => {
    if (!works) return route.fulfill({ body: '<html>Erreur</html>' });
    received += route.request().postDataJSON().answers.length;
    await route.fulfill({ json: { ok: true } });
  });
  await open(page, '#prs', API);
  const failed = page.waitForResponse(ADDRESS);
  await answer(page, () => press(page, 'Juste'));
  await failed;
  works = true;
  await page.reload();
  await expect.poll(() => received).toBe(1);
});

test('shows the progress of everyone, and starts with the words others have started', async ({ page }) => {
  const { fr, pos, tr } = JSON.parse(readFileSync('dist/pwa/valider/data/prs.json', 'utf8'))[2000];
  const quote = (t: string) => `"${t.replaceAll('"', '""')}"`;
  const csv = (body: string) => ({ body: `\uFEFFLangue\n${body}\n`, contentType: 'text/csv; charset=utf-8' });
  await page.route('**/valider/statistiques.csv', (route) => route.fulfill(csv('prs,5000,1200,340,10,850,2000\nvi,5000,0,0,0,0,0')));
  await page.route('**/valider/bilan-prs.csv', (route) => route.fulfill(csv(`prs,${quote(fr)},${pos},${quote(tr)},2,0,0,0,en cours`)));
  await page.route(ADDRESS, (route) => route.fulfill({ json: { ok: true } }));
  await open(page, '', API);
  await expect(page.getByText(/Tous ensemble\s: 1\s200 vus, 340 approuvés/)).toBeVisible();
  await expect(page.getByText(/Tous ensemble/)).toHaveCount(1);
  await check(page);
  await page.getByRole('link', { name: /دری/ }).click();
  await expect(page.locator('[aria-live=polite] bdi').first()).toHaveText(fr);
  await answer(page, () => press(page, 'Juste'));
  // Already answered here: it does not come back, even though the totals still list it.
  await page.reload();
  await expect(card(page)).toBeVisible();
  expect(await word(page)).not.toContain(`${fr} : ${tr}`);
});

test('keyboard and swipes answer, and a complete mosaic is celebrated', async ({ page }) => {
  await open(page, '#vi');
  await expect(card(page)).toBeVisible();
  await answer(page, () => page.keyboard.press('ArrowRight'));
  await answer(page, () => page.keyboard.press('ArrowDown'));
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByLabel('La bonne traduction')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Tuiles : 1 sur 36')).toBeVisible();
  await answer(page, async () => {
    const box = (await card(page).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 220, box.y + 60, { steps: 8 });
    await page.mouse.up();
  });
  await expect(page.getByText('Tuiles : 2 sur 36')).toBeVisible();
  for (let i = 3; i < 36; i++) await answer(page, () => page.keyboard.press('ArrowRight'));
  await page.waitForTimeout(360);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('heading', { name: 'Mosaïque terminée !' })).toBeFocused();
  await page.waitForTimeout(1500);
  await check(page);
  await press(page, 'Mosaïque suivante');
  await expect(page.getByText('Mosaïque 2')).toBeVisible();
  await expect(page.getByText('Tuiles : 0 sur 36')).toBeVisible();
});

test('cards show that they can be swiped, until the player has done it', async ({ page }) => {
  await open(page, '#vi');
  await expect(page.locator('[data-chevron]')).toHaveCount(2);
  await expect(page.locator('[data-swipe]')).toBeVisible();
  const shift = () => card(page).evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e);
  await expect.poll(shift, { intervals: [50] }).toBeGreaterThan(40);
  await expect.poll(shift, { intervals: [50] }).toBeLessThan(-40);
  await expect.poll(shift).toBe(0);
  await expect(page.getByText('Tuiles : 0 sur 36')).toBeVisible();
  await answer(page, () => press(page, 'Juste'));
  await page.waitForTimeout(1800);
  expect(await shift()).toBe(0);
  await answer(page, async () => {
    const box = (await card(page).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 220, box.y + 60, { steps: 8 });
    await page.mouse.up();
  });
  await expect(page.locator('[data-swipe]')).toHaveCount(0);
  await page.reload();
  await expect(card(page)).toBeVisible();
  await expect(page.locator('[data-chevron]')).toHaveCount(2);
  await expect(page.locator('[data-swipe]')).toHaveCount(0);
});

test('a missing word can be proposed, and existing ones are pointed out', async ({ page }) => {
  await open(page, '#prs/mot');
  await page.getByLabel('Mot en français').fill('ecole');
  await expect(page.getByRole('status')).toContainText('مکتب');
  await check(page);
  await page.getByLabel('Mot en français').fill('raton laveur roux');
  await page.getByLabel('Traduction en dari').fill('ایکس');
  await press(page, 'Envoyer');
  await expect(page.getByRole('status')).toContainText('« raton laveur roux » est noté');
  const queue = await page.evaluate(() => JSON.parse(localStorage.getItem('word-mosaic')!).queue);
  expect(queue).toEqual([{ kind: 'new', lang: 'prs', fr: 'raton laveur roux', tr: 'ایکس', note: '' }]);
});

for (const [width, height, size, uis] of [[320, 640, 200, ['fr', 'ar', 'pt', 'ru', 'uk']], [320, 640, 200, ['zh', 'vi', 'fa', 'prs', 'ro']], [375, 667, 100, ['fr', 'ar', 'ru', 'vi', 'prs']], [1280, 720, 100, ['fr', 'ar']]] as const)
  test(`nothing is cut off at ${width} px, text at ${size}% (${uis.join(' ')})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const ui of uis)
      for (const hash of ['', '#prs', '#prs/mot']) {
        await page.goto('about:blank');
        await page.addInitScript((u) => localStorage.setItem('word-mosaic', JSON.stringify({ ui: u })), ui);
        await open(page, hash);
        await page.addStyleTag({ content: `html{font-size:${size}%}${WIDE}` });
        await expect(page.locator('main h1')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${ui} ${hash}`).toBeLessThanOrEqual(0);
        const cut = await page.locator('button, a, h1, [data-card] p').evaluateAll((all) => all.filter((e) => !e.closest('.sr-only') && !e.classList.contains('sr-only') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent));
        expect(cut, `${ui} ${hash}`).toEqual([]);
      }
  });

test.describe('on a device in Persian', () => {
  test.use({ locale: 'fa-IR' });
  test('the page is in Persian, and Persian and Dari come first', async ({ page }) => {
    await open(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { name: 'برای تو' })).toBeVisible();
    expect(await page.locator('main ul').first().locator('a').evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual(['#fa', '#prs']);
    await expect(page.locator('footer')).toContainText('ترجمهٔ برنامه بررسی نشده است');
    await check(page);
  });
});

test('the languages played or used in the dictionary come first', async ({ page }) => {
  const first = () => page.locator('main ul').first().locator('a').evaluateAll((all) => all.map((a) => a.getAttribute('href')));
  await open(page);
  await expect(page.getByRole('heading', { name: 'Choisis une langue' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tes mosaïques terminées' })).toHaveCount(0);
  await expect(page.locator('footer')).not.toContainText('non révisée');
  await page.evaluate(() => localStorage.setItem('dictionary-preferences', JSON.stringify({ first: 'fr', second: 'ro' })));
  await open(page, '#uk');
  await page.reload();
  await expect(card(page)).toBeVisible();
  await answer(page, () => press(page, 'Juste'));
  await page.getByRole('link', { name: 'Accueil' }).click();
  await expect(page.getByRole('heading', { name: 'Pour toi' })).toBeVisible();
  expect(await first()).toEqual(['#uk', '#ro']);
});

test('on a small phone, the answers stay on the screen with the longest definitions', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const all = JSON.parse(readFileSync('dist/pwa/valider/data/vi.json', 'utf8')) as { gloss: string; tr: string }[];
  all.sort((a, b) => b.gloss.length - a.gloss.length || b.tr.length - a.tr.length);
  // Translations are written smaller above 8 and 24 letters.
  const words = [24, 25, 9, 8].map((n) => all.find((w) => (n === 25 ? w.tr.length >= n : w.tr.length === n))!);
  let word = words[0];
  await page.route('**/valider/data/vi.json', (route) => route.fulfill({ json: [word] }));
  for (const [i, ui] of ['ru', 'ru', 'ru', 'ru', 'fr', 'vi', 'ar'].entries()) {
    word = words[i % 4];
    await page.goto('about:blank');
    await page.addInitScript((u) => localStorage.setItem('word-mosaic', JSON.stringify({ ui: u })), ui);
    await open(page, '#vi');
    await expect(card(page)).toBeVisible();
    // The letters are wider on some devices.
    for (const font of ['', WIDE]) {
      if (font) await page.addStyleTag({ content: font });
      expect(await page.locator('.choices button').nth(1).evaluate((e) => e.getBoundingClientRect().bottom), `${ui} ${word!.tr} ${font}`).toBeLessThanOrEqual(667);
    }
  }
});

test('finished mosaics have their own line and cover nothing', async ({ page }) => {
  await page.addInitScript(() => {
    const words = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${i}|noun|x`, 1]));
    localStorage.setItem('word-mosaic', JSON.stringify({ ui: 'fr', done: { prs: words(300), vi: words(85), zh: words(41), pt: words(80), uk: words(3) } }));
  });
  for (const width of [375, 1200]) {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    const mine = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Tes mosaïques terminées' }) });
    await expect(mine.locator('li')).toHaveCount(4);
    await expect(mine.locator('li').filter({ hasText: 'دری' }).getByRole('img')).toHaveCount(6);
    await expect(mine).toContainText('+2');
    await check(page);
    const covered = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('main h2, main li > a, main section li')].map((e) => ({ name: (e.textContent || 'mosaics').slice(0, 20), r: e.getBoundingClientRect() }));
      return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1).map((b) => `${a.name} / ${b.name}`));
    });
    expect(covered, `${width} px`).toEqual([]);
  }
});

test('Arabic page: directions are mirrored', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('word-mosaic', JSON.stringify({ ui: 'ar' })));
  await open(page, '#uk');
  await expect(card(page)).toBeVisible();
  await check(page);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('main').getByText('القطع: 1 من 36')).toBeVisible();
});

test('the demonstration stops when a correction is written', async ({ page }) => {
  await open(page, '#vi');
  await expect(card(page)).toBeVisible();
  await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('[data-card]')!).transform).e > 20);
  await press(page, 'À corriger');
  await page.waitForTimeout(400);
  expect(await card(page).evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e)).toBe(0);
  await check(page);
});

test('Arabic page: the page stays still while a card moves', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.addInitScript(() => localStorage.setItem('word-mosaic', JSON.stringify({ ui: 'ar' })));
  await open(page, '#vi');
  await expect(card(page)).toBeVisible();
  await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('[data-card]')!).transform).e < -40);
  expect(await page.evaluate(() => [scrollX, document.querySelector('h1')!.getBoundingClientRect().right <= innerWidth, document.documentElement.scrollWidth - innerWidth])).toEqual([0, true, 0]);
});

test('works with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '#prs');
  await expect(card(page)).toBeVisible();
  await answer(page, () => press(page, 'Juste'));
  await expect(page.locator('main > div > svg')).toHaveCount(0);
  await expect(page.locator('[data-swipe]').last()).toBeVisible();
  await page.waitForTimeout(1800);
  expect(await card(page).evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e)).toBe(0);
  await expect(page.getByText('Tuiles : 1 sur 36')).toBeVisible();
});

test('the installed dictionary lets the game page through', async ({ page }) => {
  await page.goto(server.url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.goto(`${server.url}valider/index.html`);
  await expect(page.getByRole('heading', { name: 'La mosaïque des mots' })).toBeVisible();
});
