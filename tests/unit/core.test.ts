import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { Dictionary, findLines } from '../../src/core/dictionary.ts';
import { distance } from '../../src/core/distance.ts';
import { normalize } from '../../src/core/normalize.ts';
import { phonetic } from '../../src/core/phonetic.ts';
import { searchAll, WordIndex } from '../../src/core/search.ts';
import { deviceLanguages } from '../../src/i18n/device.ts';
import { isTrial, languageName, ownName, translator, UI_LANGS } from '../../src/i18n/index.ts';
import { LANGS, UNREVIEWED } from '../../tools/config.ts';
import { encodePacks, type SourceEntry } from '../../tools/encode.ts';
import { blockKey, otherSpellings, tidy } from '../../tools/tidy.ts';
import { isUnsuitable } from '../../tools/unsuitable.ts';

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

test('normalize ignores Vietnamese tones and stroke', () => {
  expect(normalize('Đường')).toBe('duong');
  expect(normalize('trường')).toBe('truong');
});

test('tidy cleans the source words of the languages added later', () => {
  expect(tidy('шко\u0301ла', 'ru')).toBe('школа');
  expect(tidy('йод', 'ru')).toBe('йод');
  expect(tidy('полiцiя', 'uk')).toBe('поліція');
  expect(tidy('şcoală', 'ro')).toBe('școală');
  expect(tidy('كيلو', 'fa')).toBe('کیلو');
  expect(tidy('學校', 'zh')).toBe('学校');
  expect(tidy('窗帘 (Chuānglián)', 'zh')).toBe('窗帘');
  expect(tidy('烤房 kao3 fang2', 'zh')).toBe('');
  expect(tidy('mорозиво', 'uk')).toBe('морозиво');
  expect(tidy('sair (2)', 'pt')).toBe('sair');
  expect(tidy('potsilunok', 'uk')).toBe('');
  expect(tidy('كيلو', 'ar')).toBe('كيلو');
});

test('Chinese words can be typed in pinyin and in traditional characters', () => {
  expect(otherSpellings('学校', 'zh')).toEqual(['xuexiao', '學校']);
  expect(otherSpellings('女人', 'zh')).toEqual(['nuren']);
  expect(otherSpellings('escola', 'pt')).toEqual([]);
  const index = new WordIndex('zh', ['女人', '学校'], ['nuren', 'xuexiao'], [50, 50], undefined, ['nuren', 'xuexiao 學校']);
  for (const typed of ['xue2 xiao4', 'xuéxiào', '學校']) expect(searchAll([index], typed)[0]).toMatchObject({ word: '学校', kind: 'exact' });
  expect(searchAll([index], 'nv')[0]).toMatchObject({ word: '女人', kind: 'prefix' });
  expect(searchAll([index], 'xueshao')[0]?.word).not.toBe('女人');
});

test('blocking a Vietnamese word leaves the words that differ only by tone', () => {
  expect(blockKey('Đĩ', 'vi')).toBe(blockKey('đĩ', 'vi'));
  expect(blockKey('đĩ', 'vi')).not.toBe(blockKey('đi', 'vi'));
});

test('sexual definitions are removed, but not health words or lookalikes', () => {
  expect(isUnsuitable('jouet', 'Objet à fonction érotique destiné à provoquer le plaisir.')).toBe(true);
  expect(isUnsuitable('avoir', 'Posséder sexuellement une femme.')).toBe(true);
  expect(isUnsuitable('jouet', 'Objet servant à jouer.')).toBe(false);
  expect(isUnsuitable('préservatif', 'Étui destiné à protéger lors des rapports sexuels.')).toBe(false);
  expect(isUnsuitable('chlamydia', 'Infection sexuellement transmissible.')).toBe(false);
  expect(isUnsuitable('cornée', 'Partie transparente insérée dans la sclérotique de l’œil.')).toBe(false);
  expect(isUnsuitable('libertaire', 'Fondé sur les idées libre-échangistes.')).toBe(false);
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
  const vars = (v: string) => (v.match(/\{\w+\}/g) ?? []).sort();
  for (const l of Object.keys(UI_LANGS)) {
    load(l).forEach(([k, v], i) => expect(vars(v), `${l} ${k}`).toEqual(vars(load('fr')[i]![1])));
    expect(load(l).map(([k]) => k)).toEqual(fr);
    expect(load(l).filter(([, v]) => !v)).toEqual([]);
  }
});

test('the interface exists in the language of every dictionary', () => {
  expect(Object.keys(UI_LANGS).sort()).toEqual(['fr', ...Object.keys(LANGS)].sort());
  for (const lang of Object.keys(UI_LANGS)) expect(ownName(lang)).not.toBe(lang);
  for (const lang of UNREVIEWED) expect(isTrial(lang)).toBe(true);
});

test('device settings give the languages of the app', () => {
  expect(deviceLanguages(['fr-CA', 'zh-Hant-TW', 'fr', 'pt-BR'])).toEqual(['fr', 'zh', 'pt']);
  expect(deviceLanguages(['fa-AF', 'prs-AF', 'fa-IR'])).toEqual(['prs', 'fa']);
});
