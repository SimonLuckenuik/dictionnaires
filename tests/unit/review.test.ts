import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';
import { design, TILES } from '../../src/review/mosaic.tsx';
import { GAME_TEXTS } from '../../src/review/texts.ts';
import { readMarks } from '../../tools/review-lists.ts';

/** Runs the Google script against sheets kept in memory. */
function sheet() {
  const sheets: Record<string, unknown[][]> = {};
  const make = (name: string) => {
    const rows = (sheets[name] ??= []);
    return {
      getLastRow: () => rows.length,
      getLastColumn: () => rows[0]?.length ?? 0,
      setFrozenRows() {},
      getDataRange: () => ({ getValues: () => rows.map((r) => [...r]) }),
      getRange: (row: number, _col: number, height: number) => {
        const range = {
          setValues(values: unknown[][]) {
            // Like Google Sheets: a leading apostrophe means text and is not part of the value.
            values.forEach((v, i) => (rows[row - 1 + i] = v.map((c) => (typeof c === 'string' ? c.replace(/^'/, '') : c))));
            return range;
          },
          setFontWeight: () => range,
          clearContent: () => (rows.splice(row - 1, height), range),
        };
        return range;
      },
    };
  };
  const context: Record<string, any> = {
    SpreadsheetApp: { flush() {}, getActiveSpreadsheet: () => ({ getSheetByName: (n: string) => (sheets[n] ? make(n) : null), insertSheet: make }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: {}, createTextOutput: (s: string) => ({ setMimeType: () => s }) },
  };
  runInNewContext(readFileSync('docs/validation/Code.gs', 'utf8'), context);
  const post = (device: string, ...answers: object[]) => context.doPost({ postData: { contents: JSON.stringify({ device, answers }) } }) as string;
  return { sheets, post, context };
}
const answer = (tr: string, verdict: string, suggestion = '') => ({ kind: 'review', lang: 'prs', fr: 'école', pos: 'noun', tr, verdict, suggestion });

test('the Google script stores answers and sums them up by word', () => {
  const { sheets, post, context } = sheet();
  expect(JSON.parse(post('a', answer('x', 'ok'), answer('y', 'fix', '=1+1')))).toEqual({ ok: true });
  post('b', answer('x', 'ok'), answer('y', 'fix', '=1+1'));
  post('b', answer('x', 'ok'));
  post('c', answer('x', 'skip'), { kind: 'new', lang: 'prs', fr: 'tuque', tr: 'z', note: '' });
  context.mettreAJourBilan();
  expect(sheets['Bilan']!.slice(1)).toEqual([
    ['prs', 'école', 'noun', 'y', 0, 2, 0, '=1+1 (2)', 'à trancher'],
    ['prs', 'école', 'noun', 'x', 2, 0, 1, '', 'en cours'],
  ]);
  expect(sheets['Mots proposés']![1]!.slice(1)).toEqual(['prs', 'tuque', 'z', '', 'c']);
  post('d', answer('x', 'ok'));
  context.mettreAJourBilan();
  expect(sheets['Bilan']![2]!.at(-1)).toBe('approuvé');
  expect(sheets['Bilan']).toHaveLength(3);
});

test('text from players can never become a formula', () => {
  const { context } = sheet();
  expect(context.texte('=IMPORTXML("x")')).toBe('\'=IMPORTXML("x")');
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
