import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { normalize } from '../src/core/normalize.ts';
import { BLOCK, PART, code, FORMAT, GENDERS, PIVOT, type Details, type LangData, type PackFile, type PivotData, type Sense } from '../src/core/pack.ts';
import { phonetic } from '../src/core/phonetic.ts';
import { otherSpellings } from './tidy.ts';

export interface SourceEntry {
  word: string;
  pos: string;
  gender: string;
  ipa: string;
  pop: number;
  senses: Sense[];
  forms: string[];
  keepForms?: boolean;
  /** Language, meaning number or -1, word. */
  links: [string, number, string][];
}

/** The same words are in several editions, and some phonetic libraries are slow. */
const CACHE_FILE = 'data-cache/phonetic.json';
const version = createHash('sha256');
for (const f of ['src/core/phonetic.ts', 'src/core/normalize.ts', 'package-lock.json']) if (existsSync(f)) version.update(readFileSync(f));
const cacheVersion = version.digest('hex');
const saved = existsSync(CACHE_FILE) ? (JSON.parse(readFileSync(CACHE_FILE, 'utf8')) as { version: string; keys: [string, string][] }) : undefined;
const cache = new Map<string, string>(saved?.version === cacheVersion ? saved.keys : []);
export const saveCache = () => writeFileSync(CACHE_FILE, JSON.stringify({ version: cacheVersion, keys: [...cache] }));

function sound(word: string, lang: string): string {
  const id = `${lang}:${word}`;
  let key = cache.get(id);
  if (key === undefined) cache.set(id, (key = phonetic(word, lang)));
  return key;
}

const pack = (value: unknown) => gzipSync(JSON.stringify(value), { level: 9 }).toString('base64');
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Turns entries, sorted by word, into pack files. `build` is filled in by the caller. */
export function encodePacks(entries: SourceEntry[], langs: string[], meta: Pick<PackFile, 'source' | 'sourceDate' | 'licence'>): { files: PackFile[]; parts: string[][]; forms: string } {
  const base = { format: FORMAT, build: '', ...meta };
  const posNames = [...new Set(entries.map((e) => e.pos))];
  const forms: [key: string, line: string][] = [];
  entries.forEach((e, i) => {
    // Forms of words translated nowhere are left out: they are very rare and would double the size.
    if (!e.pop && !e.keepForms) return;
    if (i && entries[i - 1]!.word === e.word && entries[i - 1]!.pop) return;
    const own = normalize(e.word);
    for (const f of new Set(e.forms.map(normalize))) if (f && f !== own) forms.push([`${f}\t`, `${f}\t${i}`]);
  });
  const data: PivotData = {
    words: entries.map((e) => e.word).join('\n'),
    ph: entries.map((e) => sound(e.word, PIVOT)).join('\n'),
    posNames,
    pos: entries.map((e) => code(posNames.indexOf(e.pos))).join(''),
    gender: entries.map((e) => code(Math.max(0, GENDERS.indexOf(e.gender)))).join(''),
    pop: entries.map((e) => code(e.pop)).join(''),
  };
  const blocks: string[] = [];
  for (let i = 0; i < entries.length; i += BLOCK) blocks.push(pack(entries.slice(i, i + BLOCK).map((e): Details => [e.ipa, e.senses])));
  const parts: string[][] = [];
  for (let i = 0; i < blocks.length; i += PART) parts.push(blocks.slice(i, i + PART));
  const files: PackFile[] = [{ ...base, lang: PIVOT, data: pack(data) }];

  for (const lang of langs) {
    const words = [...new Set(entries.flatMap((e) => e.links.filter(([l]) => l === lang).map(([, , w]) => w)))].sort(compare);
    const ids = new Map(words.map((w, i) => [w, i]));
    const links: number[] = [];
    let last = 0;
    entries.forEach((e, i) => {
      const done = new Set<string>();
      for (const [l, sense, word] of e.links) {
        if (l !== lang || done.has(sense + word)) continue;
        done.add(sense + word);
        links.push(i - last, sense + 1, ids.get(word)!);
        last = i;
      }
    });
    const alt = words.map((w) => otherSpellings(w, lang));
    const langData: LangData = {
      words: words.join('\n'),
      // Chinese characters do not show their sound, but the first other spelling, pinyin, does.
      ph: words.map((w, i) => sound(alt[i]![0] ?? w, lang)).join('\n'),
      links,
      ...(alt.some((a) => a.length) && { alt: alt.map((a) => a.join(' ')).join('\n') }),
    };
    files.push({ ...base, lang, data: pack(langData) });
  }
  // Compared with the tab included, exactly as the lookup does.
  forms.sort((a, b) => compare(a[0], b[0]));
  return { files, parts, forms: pack(forms.map(([, line]) => line).join('\n')) };
}
