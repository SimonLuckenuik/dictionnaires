import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, expect, test, vi } from 'vitest';
import { design, TILES } from '../../src/review/mosaic.tsx';
import { arrange, pick, readProgress } from '../../src/review/order.ts';
import { GAME_TEXTS } from '../../src/review/texts.ts';
import { readMarks } from '../../tools/review-lists.ts';
import worker, { type Database, type Env } from '../../worker/index.ts';

const SITE = 'https://site.test';
const FILES: Record<string, string> = {
  'index.json': '[{"lang":"prs","words":3},{"lang":"vi","words":1}]',
  'prs-ids.txt': 'école|noun|x\nécole|noun|y\ndire "oui", non|phrase|z',
  'vi-ids.txt': 'eau|noun|nước',
};
/** The Worker with a real SQLite database, the engine of D1. */
function site(files = FILES) {
  const sqlite = new DatabaseSync(':memory:');
  const prepare = (sql: string, values: SQLInputValue[] = []): any => ({
    bind: (...v: SQLInputValue[]) => prepare(sql, v),
    run: async () => sqlite.prepare(sql).run(...values),
    first: async () => sqlite.prepare(sql).get(...values) ?? null,
  });
  const DB: Database = { prepare: (sql) => prepare(sql), batch: async (all) => { for (const s of all) await s.run(); } };
  const ASSETS = { fetch: async (url: URL) => { const f = files[url.pathname.split('/').at(-1)!]; return new Response(f, { status: f === undefined ? 404 : 200 }); } };
  const send = (body: string, headers = {}, env: Env = { DB, ASSETS }) => worker.fetch(new Request(`${SITE}/valider/reponses`, { method: 'POST', body, headers }), env);
  const post = (device: string, ...answers: object[]) => send(JSON.stringify({ device, answers }));
  const get = (path: string, method = 'GET') => worker.fetch(new Request(`${SITE}/valider/${path}`, { method }), { DB, ASSETS });
  const lines = async (path = 'bilan.csv') => (await (await get(path)).text()).trim().split('\n').slice(1);
  return { sqlite, send, post, get, lines, ASSETS };
}
const answer = (tr: string, verdict: string, suggestion = '') => ({ kind: 'review', lang: 'prs', fr: 'école', pos: 'noun', tr, verdict, suggestion });
afterEach(() => void vi.useRealTimers());

test('answers are stored once per device and summed up by word', async () => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 24, 12) });
  const { post, get, lines, sqlite } = site();
  expect(await (await post('a', answer('x', 'ok'), answer('y', 'fix', 'mieux'))).json()).toEqual({ ok: true });
  await post('b', answer('x', 'fix', 'erreur de doigt'));
  await post('b', answer('x', 'ok'), answer('y', 'ok'));
  await post('b', answer('x', 'ok'));
  await post('c', answer('x', 'skip'), { kind: 'new', lang: 'prs', fr: 'tuque', tr: 'z', note: '' });
  expect(await lines()).toEqual(['prs,"école",noun,"y",1,1,0,1,à trancher', 'prs,"école",noun,"x",2,0,1,0,en cours']);
  await post('d', answer('x', 'ok'), { kind: 'review', lang: 'vi', fr: 'eau', pos: 'noun', tr: 'nước', verdict: 'ok' });
  // Made once a day, except that the first answers of a language appear at once.
  expect(await lines()).toEqual(['prs,"école",noun,"y",1,1,0,1,à trancher', 'prs,"école",noun,"x",2,0,1,0,en cours', 'vi,"eau",noun,"nước",1,0,0,0,en cours']);
  vi.advanceTimersByTime(13 * 3_600_000);
  expect(await lines()).toEqual(['prs,"école",noun,"y",1,1,0,1,à trancher', 'prs,"école",noun,"x",3,0,1,0,approuvé', 'vi,"eau",noun,"nước",1,0,0,0,en cours']);
  expect(await lines('bilan-vi.csv')).toHaveLength(1);
  expect(await lines('statistiques.csv')).toEqual(['prs,3,2,1,1,0,6', 'vi,1,1,0,0,1,1']);
  expect(readProgress(await (await get('statistiques.csv')).text())).toEqual({ prs: { seen: 2, approved: 1 }, vi: { seen: 1, approved: 0 } });
  expect(sqlite.prepare('SELECT fr, tr, device FROM proposals').all()).toEqual([{ fr: 'tuque', tr: 'z', device: 'c' }]);
});

test('the public file never contains texts typed by players', async () => {
  const { post, get, sqlite } = site();
  await post('a', answer('INSULTE', 'ok'), answer('x', 'fix', 'INSULTE'), { ...answer('x', 'ok'), pos: 'INSULTE' }, { ...answer('x', 'ok'), lang: 'INSULTE' }, { kind: 'new', lang: 'prs', fr: 'INSULTE', tr: 'INSULTE', note: 'INSULTE' });
  await post('b', { ...answer('z', 'ok'), fr: 'dire "oui", non', pos: 'phrase' });
  const response = await get('bilan.csv');
  const csv = await response.text();
  expect(csv).not.toContain('INSULTE');
  expect(csv).toContain('prs,"dire ""oui"", non",phrase,"z",1,');
  expect(response.headers.get('Content-Type')).toContain('text/csv');
  expect(sqlite.prepare('SELECT count(*) AS n FROM answers WHERE listed = 0').get()).toEqual({ n: 2 });
});

test('the server refuses what the game never sends, and says when it cannot store', async () => {
  const { send, get, post, ASSETS } = site();
  const good = JSON.stringify({ device: 'a', answers: [answer('x', 'ok')] });
  expect((await send('{')).status).toBe(400);
  expect((await send('null')).status).toBe(400);
  expect((await send(JSON.stringify({ answers: Array(101).fill(answer('x', 'ok')) }))).status).toBe(400);
  expect((await send(good, { Origin: 'https://ailleurs.test' })).status).toBe(403);
  expect((await send(good, { Origin: SITE })).status).toBe(200);
  expect((await post('a', null as never, answer('x', 'autre'))).status).toBe(200);
  expect((await get('bilan.csv', 'DELETE')).status).toBe(405);
  expect((await get('bilan-xx.csv')).status).toBe(404);
  expect((await get('autre')).status).toBe(404);
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect((await send(good, {}, { ASSETS })).status).toBe(503);
  // A server newer than the website must not lose answers.
  expect((await site({ 'index.json': FILES['index.json']! }).post('a', answer('x', 'ok'))).status).toBe(503);
  quiet.mockRestore();
});

test('the game sends its answers only when a database is connected', () => {
  const { api } = JSON.parse(readFileSync('valider/config.json', 'utf8')) as { api: string };
  if (api) expect(readFileSync('wrangler.jsonc', 'utf8')).toMatch(/^[^/\n]*"d1_databases"/m);
});

test('words that others have started come first, settled ones are gone, and nobody sees a word twice', async () => {
  const words = ['neuf', 'approuvé', 'un oui', 'deux oui', 'contesté', 'cinq avis', 'dit "oui", non', 'passé'].map((fr) => ({ fr, pos: 'noun', tr: 'x', gloss: '' }));
  const { post, get } = site({ 'index.json': '[{"lang":"prs","words":8}]', 'prs-ids.txt': words.map((w) => `${w.fr}|noun|x`).join('\n') });
  const say = (device: string, all: Record<string, string>) => post(device, ...Object.entries(all).map(([fr, verdict]) => ({ ...answer('x', verdict), fr })));
  await say('a', { approuvé: 'ok', 'un oui': 'ok', 'deux oui': 'ok', contesté: 'ok', 'cinq avis': 'fix', 'dit "oui", non': 'fix', passé: 'skip' });
  await say('b', { approuvé: 'ok', 'deux oui': 'ok', contesté: 'fix', 'cinq avis': 'ok' });
  await say('c', { approuvé: 'ok', contesté: 'ok', 'cinq avis': 'ok' });
  for (const d of ['d', 'e']) await say(d, { 'cinq avis': 'ok' });
  const groups = arrange(words, await (await get('bilan-prs.csv')).text());
  expect(groups.map((g) => g.map((w) => w.fr))).toEqual([['contesté', 'deux oui', 'un oui', 'dit "oui", non'], ['neuf', 'passé']]);

  const order: string[] = [];
  const done: Record<string, 1> = {};
  for (let w = pick(groups, done, 0); w; w = pick(groups, done, 0)) {
    order.push(w.fr);
    done[`${w.fr}|noun|x`] = 1;
  }
  expect(order).toHaveLength(6);
  expect(new Set(order).size).toBe(6);
  expect(order.slice(4).sort()).toEqual(['neuf', 'passé']);
  // Without totals, every word is offered in the usual order.
  expect(arrange(words, '')).toEqual([[], words]);
});

test('the same French word does not come back in a session, unless nothing else is left', () => {
  const words = ['a', 'a', 'a', 'b', 'c'].map((fr, i) => ({ fr, pos: 'noun', tr: String(i), gloss: '' }));
  for (let round = 0; round < 30; round++) {
    const done: Record<string, 1> = {};
    const order: string[] = [];
    let now = pick([words.slice(0, 3), words.slice(3)], done, 0);
    let next = pick([words.slice(0, 3), words.slice(3)], done, 0, [now]);
    while (now) {
      order.push(now.fr);
      done[`${now.fr}|noun|${now.tr}`] = 1;
      now = next;
      next = pick([words.slice(0, 3), words.slice(3)], done, 0, [now]);
    }
    expect(order.slice(0, 3).sort()).toEqual(['a', 'b', 'c']);
    expect(order).toHaveLength(5);
  }
  // A word answered in an earlier session may come back with another translation.
  expect(pick([words.slice(0, 3)], { 'a|noun|0': 1 }, 1)?.fr).toBe('a');
});

test('hand-written lists tell what to review first', () => {
  const marks = readMarks('# note\n??a|noun|x/y\n?b|noun|z\nc|verb|w/\n', 'prs');
  expect([...marks]).toEqual([['a|noun|x', 0], ['a|noun|y', 0], ['b|noun|z', 1], ['c|verb|w', -1]]);
});

test('mosaics are stable, complete and symmetrical', () => {
  const { tiles } = design('prs', 3);
  expect(design('prs', 3).tiles).toEqual(tiles);
  expect(design('prs', 4).tiles).not.toEqual(tiles);
  expect(new Set(tiles.map((t) => `${t.x},${t.y}`)).size).toBe(TILES);
  const at = (x: number, y: number) => tiles.find((t) => t.x === x && t.y === y)!;
  expect(at(0, 1).path).toBe(at(5, 4).path);
});

test('every game text has the same variables in each language', () => {
  const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const texts of Object.values(GAME_TEXTS))
    for (const [key, text] of Object.entries(GAME_TEXTS.fr!)) expect(vars(texts[key as 'title']), key).toEqual(vars(text));
});
