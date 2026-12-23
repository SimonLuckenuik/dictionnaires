import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { Dictionary, findLines } from '../../src/core/dictionary.ts';
import { distance } from '../../src/core/distance.ts';
import { normalize } from '../../src/core/normalize.ts';
import { phonetic } from '../../src/core/phonetic.ts';
import { searchAll } from '../../src/core/search.ts';
import { languageName, translator } from '../../src/i18n/index.ts';
import { encodePacks, type SourceEntry } from '../../tools/encode.ts';

test('normalize ignores accents, ligatures, punctuation and Arabic marks', () => {
  expect(normalize('École')).toBe('ecole');
  expect(normalize('cœur')).toBe('coeur');
  expect(normalize('Aujourd’hui')).toBe(normalize("aujourd'hui"));
  expect(normalize('arc-en-ciel')).toBe('arc en ciel');
  expect(normalize('كَتَبَ')).toBe('كتب');
  expect(normalize('أرنب')).toBe(normalize('ارنب'));
  expect(normalize('مدرسة')).toBe(normalize('مدرسه'));
});

test('normalize unifies Persian and Arabic letters, for Dari', () => {
  expect(normalize('کتابی')).toBe(normalize('كتابي'));
});

test('distance counts a swap as one error and stops at the limit', () => {
  expect(distance('elehpant', 'elephant', 3)).toBe(1);
  expect(distance('chat', 'chat', 2)).toBe(0);
  expect(distance('abc', 'xyz', 1)).toBe(2);
  expect(distance('a'.repeat(100), 'a'.repeat(99), 2)).toBe(1);
});

test('phonetic keys match words that sound alike', () => {
  expect(phonetic('farmasi', 'fr')).toBe(phonetic('pharmacie', 'fr'));
  expect(phonetic('fone', 'en')).toBe(phonetic('phone', 'en'));
  expect(phonetic('cavallo', 'es')).toBe(phonetic('caballo', 'es'));
});

test('finds inflected forms in sorted text', () => {
  const text = 'alla\t3\nchevaux\t1\nchevaux\t7\nirai\t3';
  expect(findLines(text, 'chevaux')).toEqual([1, 7]);
  expect(findLines(text, 'alla')).toEqual([3]);
  expect(findLines(text, 'irai')).toEqual([3]);
  expect(findLines(text, 'chev')).toEqual([]);
  expect(findLines('', 'x')).toEqual([]);
});

const entry = (word: string, pop: number, senses: string[], links: SourceEntry['links'], forms: string[] = []): SourceEntry => ({
  word, pop, links, forms, pos: 'noun', gender: 'm', ipa: '', senses: senses.map((g) => [g]),
});
const { files: packs, parts, forms } = encodePacks(
  [
    entry('avocat', 50, ['juriste'], [['es', 0, 'abogado'], ['en', 0, 'lawyer']]),
    entry('avocat', 40, ['fruit'], [['es', 0, 'aguacate'], ['en', 0, 'avocado']]),
    entry('cheval', 90, ['animal'], [], ['chevaux']),
    entry('rare', 3, ['un', 'deux'], [['es', -1, 'raro'], ['en', 0, 'rare']]),
  ],
  ['es', 'en'],
  { source: '', sourceDate: '', licence: '' },
);
const dictionary = await Dictionary.open(packs[0]!, async (i) => parts[i]!);
await dictionary.addForms(forms);
for (const p of packs.slice(1)) await dictionary.add(p);

describe('dictionary', () => {
  test('keeps meanings separate', async () => {
    expect((await dictionary.lookup('avocat', 'fr', 'es')).map((e) => e.meanings[0]!.translations)).toEqual([['abogado'], ['aguacate']]);
  });
  test('goes through French by meaning', async () => {
    const [entry] = await dictionary.lookup('aguacate', 'es', 'en');
    expect(entry!.meanings).toHaveLength(1);
    expect(entry!.meanings[0]).toMatchObject({ translations: ['avocado'], via: ['avocat'] });
  });
  test('never uses an unknown meaning for an indirect translation', async () => {
    expect(await dictionary.lookup('raro', 'es', 'en')).toEqual([]);
  });
  test('rejects packs from another build', async () => {
    await expect(dictionary.add({ ...packs[1]!, build: 'y' })).rejects.toThrow('mismatch');
  });
  test('finds the base word of an inflected form', () => {
    expect(searchAll([dictionary.index('fr')], 'chevaux')[0]).toMatchObject({ word: 'cheval', kind: 'form' });
  });
  test('labels corrections instead of replacing silently', () => {
    expect(searchAll([dictionary.index('fr')], 'chaval')[0]).toMatchObject({ word: 'cheval', kind: 'close' });
  });
});

test('menus name each language in the interface language, in French and in itself', () => {
  const name = (ui: string, lang: string) => languageName(translator(ui), lang).replace(/[\u2068\u2069]/g, '');
  expect(name('fr', 'fr')).toBe('français');
  expect(name('fr', 'es')).toBe('espagnol (Español)');
  expect(name('en', 'es')).toBe('Spanish (espagnol, Español)');
  expect(name('en', 'fr')).toBe('French (français)');
  expect(name('en', 'prs')).toBe('Dari (دری)');
  expect(name('ar', 'en')).toBe('الإنجليزية (anglais, English)');
});

test('every interface language has the same texts', () => {
  const load = (l: string) => Object.entries(JSON.parse(readFileSync(`src/i18n/${l}.json`, 'utf8')) as Record<string, string>);
  const fr = load('fr').map(([k]) => k);
  for (const l of ['en', 'es', 'ar']) {
    expect(load(l).map(([k]) => k)).toEqual(fr);
    expect(load(l).filter(([, v]) => !v)).toEqual([]);
  }
});
