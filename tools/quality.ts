import { readFileSync } from 'node:fs';
import { normalize } from '../src/core/normalize.ts';
import { searchAll } from '../src/core/search.ts';
import type { Dictionary } from '../src/core/dictionary.ts';

export interface Quality { lang: string; total: number; hits: number; missing: string[]; misses: string[] }

/** With `pairs`, each language is searched together with this one, as students do. */
export const partner = (lang: string) => (lang === 'fr' ? 'en' : 'fr');

/** Share of test misspellings whose intended word is in the first five results. */
export function measureQuality(dictionary: Dictionary, pairs = false, files = ['tests/quality/misspellings.json', 'tests/quality/holdout.json']): Quality[] {
  const sets: Record<string, Record<string, string>> = {};
  for (const file of files)
    for (const [lang, cases] of Object.entries(JSON.parse(readFileSync(file, 'utf8')) as typeof sets)) sets[lang] = { ...sets[lang], ...cases };
  return Object.entries(sets).filter(([lang]) => dictionary.has(lang)).map(([lang, cases]) => {
    const index = dictionary.index(lang);
    const known = new Set(index.words.map(normalize));
    const r: Quality = { lang, total: 0, hits: 0, missing: [], misses: [] };
    for (const [typed, wanted] of Object.entries(cases)) {
      r.total++;
      const list = searchAll(pairs && dictionary.has(partner(lang)) ? [index, dictionary.index(partner(lang))] : [index], typed, 5).map((m) => m.word);
      if (list.some((w) => normalize(w) === normalize(wanted))) r.hits++;
      else if (!known.has(normalize(wanted))) r.missing.push(wanted);
      else r.misses.push(`${typed} -> ${wanted} (got ${list.join(', ')})`);
    }
    return r;
  });
}
