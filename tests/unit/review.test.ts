import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, expect, test, vi } from 'vitest';
import { design, TILES } from '../../src/review/mosaic.tsx';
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
  vi.useFakeTimers();
  const { post, lines, sqlite } = site();
  expect(await (await post('a', answer('x', 'ok'), answer('y', 'fix', 'mieux'))).json()).toEqual({ ok: true });
  await post('b', answer('x', 'fix', 'erreur de doigt'));
  await post('b', answer('x', 'ok'), answer('y', 'ok'));
  await post('b', answer('x', 'ok'));
  await post('c', answer('x', 'skip'), { kind: 'new', lang: 'prs', fr: 'tuque', tr: 'z', note: '' });
  expect(await lines()).toEqual(['prs,"école",noun,"y",1,1,0,1,à trancher', 'prs,"école",noun,"x",2,0,1,0,en cours']);
  await post('d', answer('x', 'ok'), { kind: 'review', lang: 'vi', fr: 'eau', pos: 'noun', tr: 'nước', verdict: 'ok' });
  expect(await lines()).toHaveLength(2); // Saved totals, for ten minutes.
  vi.advanceTimersByTime(11 * 60_000);
  expect(await lines()).toEqual(['prs,"école",noun,"y",1,1,0,1,à trancher', 'prs,"école",noun,"x",3,0,1,0,approuvé', 'vi,"eau",noun,"nước",1,0,0,0,en cours']);
  expect(await lines('bilan-vi.csv')).toHaveLength(1);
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
