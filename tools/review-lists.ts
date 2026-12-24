import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PIVOT, uncode, unpack, type LangData, type PivotData } from '../src/core/pack.ts';
import type { ReviewLang, ReviewWord } from '../src/review/types.ts';
import { clean } from '../worker/index.ts';
import { loadPacks } from './load-packs.ts';
import { blockKey } from './tidy.ts';

/** Words offered for review in each language. Three people reviewing them all would take about 40 hours. */
const MOST = 5000;

/** How the hand-written list marks a word: 0 review first, 1 to review, -1 confirmed by a speaker. */
export function readMarks(text: string, lang: string): Map<string, number> {
  const marks = new Map<string, number>();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [word, pos, list] = line.replace(/^\?+/, '').split('|') as [string, string, string];
    const mark = line.startsWith('??') ? 0 : line.startsWith('?') ? 1 : -1;
    for (const w of list.split('/')) if (w.trim()) marks.set([word, pos, blockKey(w, lang)].join('|'), mark);
  }
  return marks;
}

/** Writes the lists of the validation game: words to review, and all known words to spot repeated proposals. */
export async function writeReviewLists(packs: string, out: string): Promise<void> {
  mkdirSync(out, { recursive: true });
  const { index, files, dictionary } = await loadPacks(packs);
  const pivot = await unpack<PivotData>(files.find((f) => f.lang === PIVOT)!.data);
  const french = pivot.words.split('\n');
  const langs: ReviewLang[] = [];
  for (const { lang } of index.packs.filter((p) => p.unreviewed)) {
    const data = await unpack<LangData>(files.find((f) => f.lang === lang)!.data);
    const words = data.words.split('\n');
    const marksFile = `data-overrides/${lang}.txt`;
    const marks = existsSync(marksFile) ? readMarks(readFileSync(marksFile, 'utf8'), lang) : new Map<string, number>();
    const found = new Map<string, { entry: number; sense: number; tr: string; pos: string; rank: number; pop: number }>();
    const known: Record<string, string[]> = {};
    let entry = 0;
    for (let i = 0; i < data.links.length; i += 3) {
      entry += data.links[i]!;
      const sense = data.links[i + 1]! - 1;
      const tr = words[data.links[i + 2]!]!;
      const fr = french[entry]!;
      const pos = pivot.posNames[uncode(pivot.pos, entry)]!;
      const list = (known[fr] ??= []);
      if (!list.includes(tr)) list.push(tr);
      const mark = marks.get([fr, pos, blockKey(tr, lang)].join('|')) ?? 2;
      // Proper nouns are rarely wrong and are not school vocabulary.
      if (mark < 0 || pos === 'name') continue;
      const id = [fr, pos, tr].join('|');
      const before = found.get(id);
      if (!before || (before.sense < 0 && sense >= 0)) found.set(id, { entry, sense, tr, pos, rank: mark, pop: uncode(pivot.pop, entry) });
    }
    const chosen = [...found.values()].sort((a, b) => a.rank - b.rank || b.pop - a.pop).slice(0, MOST);
    const list: ReviewWord[] = [];
    for (const { entry: e, sense, tr, pos } of chosen) {
      const gloss = sense < 0 ? '' : ((await dictionary.details(e))[1][sense]?.[0] ?? '');
      list.push({ fr: french[e]!, pos, tr, gloss: gloss.length > 180 ? `${gloss.slice(0, 180).replace(/\s+\S*$/, '')}…` : gloss });
    }
    writeFileSync(`${out}/${lang}.json`, JSON.stringify(list));
    // Lets worker/index.ts recognize the words of the game without reading the whole list.
    writeFileSync(`${out}/${lang}-ids.txt`, list.map((w) => [w.fr, w.pos, w.tr].map(clean).join('|')).join('\n'));
    writeFileSync(`${out}/${lang}-known.json`, JSON.stringify(known));
    langs.push({ lang, words: list.length });
  }
  writeFileSync(`${out}/index.json`, JSON.stringify(langs));
  console.log('Words to review:', langs.map((l) => `${l.lang} ${l.words}`).join(' | '));
}
