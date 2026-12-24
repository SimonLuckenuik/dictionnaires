import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { normalize } from '../src/core/normalize.ts';
import { FORMAT, FORMS, partName, PIVOT, type PackIndex, type Sense } from '../src/core/pack.ts';
import { BLOCKED_TAGS, CACHE, CORE_WORDS, EXTRACT, isLocal, LABELS, LANGS, OUT, SOURCE, UNREVIEWED, type Form, type Lemma } from './config.ts';
import { encodePacks, saveCache, type SourceEntry } from './encode.ts';
import { blockKey, tidy } from './tidy.ts';
import { isUnsuitable } from './unsuitable.ts';

const json = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const LANG_CODES = Object.keys(LANGS);
const blockedWords = json('data-overrides/blocked.json') as Record<string, string[]>;
const blocked = Object.fromEntries([PIVOT, ...LANG_CODES].map((l) => [l, new Set((blockedWords[l] ?? []).map((w) => blockKey(w, l)))]));
const removed = new Set((json('data-overrides/remove-links.json') as string[][]).map((r) => r.join('\t')));
const { date: sourceDate } = json(`${CACHE}/source.json`) as { date: string };

const STOP = new Set('le la les un une des du de d l à au aux et ou en dans par pour sur qui que qu se s ce cette ces son sa ses est il elle on ne pas plus avec sans'.split(' '));
const tokens = (s: string) => new Set(normalize(s).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter((t) => t && !STOP.has(t)));

/** Finds the definition a translation heading refers to, or -1. */
function matchSense(heading: string, glosses: Set<string>[]): number {
  const h = tokens(heading);
  let best = -1;
  let score = 0.5;
  glosses.forEach((g, i) => {
    const smaller = Math.min(h.size, g.size);
    if (!smaller) return;
    let common = 0;
    for (const t of h) if (g.has(t)) common++;
    const s = common / smaller;
    if (common && s > score) { score = s; best = i; }
  });
  return best;
}

/** Words of one language to leave out, for example Iranian words that are not used in Dari. */
const excluded: Record<string, Set<string>> = { prs: new Set((json('data-overrides/prs-iranian.json') as string[]).map(normalize)) };
const LATIN = /[a-z]/i;
const NON_LATIN = new Set(['ar', 'prs']);

interface Item extends Lemma { senses: [string, string[]?][]; links: [string, number, string][] }
const items: Item[] = [];
const formsOf = new Map<string, Set<string>>();
const stats = { blockedSenses: 0, unsuitable: 0, blockedWords: 0, linksKnown: 0, linksUnknown: 0 };

for await (const line of createInterface({ input: createReadStream(EXTRACT) })) {
  const r = JSON.parse(line) as Lemma | Form;
  if ('f' in r) {
    for (const w of r.of) {
      let set = formsOf.get(w);
      if (!set) formsOf.set(w, (set = new Set()));
      set.add(r.f);
    }
    continue;
  }
  if (blocked[PIVOT]!.has(normalize(r.w))) { stats.blockedWords++; continue; }
  const bad = r.s.map(([, tags]) => tags.some((t) => BLOCKED_TAGS.includes(t)));
  const anyBad = bad.some(Boolean);
  stats.blockedSenses += bad.filter(Boolean).length;
  let glosses: Set<string>[] | undefined;
  const headings = new Map<string, number>();
  const senses: ([string, string[]?] | null)[] = r.s.map(([g, tags], i) => {
    if (bad[i]) return null;
    if (isUnsuitable(r.w, g)) { stats.unsuitable++; return null; }
    const labels = [...new Set(tags.map((t) => LABELS[t]).filter((t) => t !== undefined))];
    return labels.length ? [g, labels] : [g];
  });
  const raw: [string, number, string][] = [];
  for (const [lang, original, heading, number] of r.t) {
    const word = tidy(original, lang);
    if (blocked[lang]!.has(blockKey(word, lang)) || removed.has([r.w, lang, word].join('\t'))) { stats.blockedWords++; continue; }
    if (!normalize(word) || word.length > 80 || excluded[lang]?.has(normalize(word)) || (NON_LATIN.has(lang) && LATIN.test(word))) continue;
    let sense = -1;
    const n = Number(number);
    if (r.s.length === 1) sense = 0;
    else if (Number.isInteger(n) && n > 0 && n <= r.s.length) sense = n - 1;
    else if (heading) {
      if (!headings.has(heading)) {
        let at = matchSense(heading, (glosses ??= r.s.map(([g]) => tokens(g))));
        // A harmless heading may only look like a removed definition ("objet à fonction ludique"): match it with the others.
        if (at >= 0 && !bad[at] && !senses[at] && !isUnsuitable(r.w, heading)) at = matchSense(heading, glosses.map((g, i) => (senses[i] ? g : new Set())));
        // A heading that matches no definition is itself a description of the meaning.
        if (at < 0 && !anyBad && tokens(heading).size) at = senses.push(isUnsuitable(r.w, heading) ? null : [heading]) - 1;
        headings.set(heading, at);
      }
      sense = headings.get(heading)!;
    }
    if (sense >= 0 && !senses[sense]) continue;
    // An unassigned translation could belong to a removed meaning, so keep it only if the main meaning is fine.
    if (sense < 0 && (!senses[0] || (anyBad && heading))) continue;
    if (sense < 0) stats.linksUnknown++;
    else stats.linksKnown++;
    raw.push([lang, sense, word]);
  }
  if (!senses.some(Boolean)) continue;
  const position: number[] = [];
  let kept = 0;
  senses.forEach((s, i) => (position[i] = s ? kept++ : -1));
  items.push({ ...r, senses: senses.filter((s) => s !== null), links: raw.map(([l, s, w]) => [l, s < 0 ? -1 : position[s]!, w]) });
}

addWordLists();
items.sort((a, b) => (a.w < b.w ? -1 : a.w > b.w ? 1 : 0));

/** Adds the hand-written words of data-overrides/<language>.txt: "French|part of speech|word/word". */
function addWordLists() {
  for (const lang of LANG_CODES) {
    const file = `data-overrides/${lang}.txt`;
    if (!existsSync(file)) continue;
    const best = new Map<string, Item>();
    for (const e of items) {
      const id = `${e.w}|${e.p}`;
      if (!best.has(id) || best.get(id)!.n < e.n) best.set(id, e);
    }
    const unmatched: string[] = [];
    let added = 0;
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      if (!line.trim() || line.startsWith('#')) continue;
      const [word, pos, list] = line.replace(/^\?+/, '').split('|') as [string, string, string];
      const entry = best.get(`${word}|${pos}`);
      if (!entry) { unmatched.push(`${word} (${pos})`); continue; }
      const known = new Set(entry.links.filter(([l, at]) => l === lang && at >= 0).map(([, , w]) => normalize(w)));
      // A single everyday word goes with the main meaning, the one most languages translate. Several
      // words may belong to different meanings, so those are left as "not specified". So is "word/",
      // for when the main meaning in the source is not the everyday one.
      const uses = entry.senses.map((_, i) => entry.links.filter(([, at]) => at === i).length);
      const sense = entry.senses.length === 1 ? 0 : list.includes('/') ? -1 : uses.indexOf(Math.max(...uses));
      const extra = list.split('/').filter((w) => w.trim() && !known.has(normalize(w)));
      entry.links.unshift(...extra.map((w): [string, number, string] => [lang, sense, w]));
      added += extra.length;
    }
    console.log(`${file}: ${added} translations added`, unmatched.length ? `| no French entry for: ${unmatched.join(', ')}` : '');
  }
}

const files = new Map<string, string>();
type Exam = 'bilingual' | 'french';
function makePacks(list: Item[], dir: string, exam?: Exam) {
  const langs = exam === 'french' ? [] : LANG_CODES.filter((l) => !exam || !UNREVIEWED.includes(l));
  const entries = list.map((e): SourceEntry => ({
    word: e.w,
    pos: e.p,
    gender: e.g,
    // The bilingual exam edition must not contain definitions (EXAM-2, EXAM-4).
    ipa: exam === 'bilingual' ? '' : e.i,
    senses: exam === 'bilingual' ? e.senses.map((): Sense => ['']) : e.senses,
    pop: e.n,
    forms: [...(formsOf.get(e.w) ?? [])].filter((f) => !f.includes(' ') && !blocked[PIVOT]!.has(normalize(f))),
    keepForms: isLocal(e),
    links: exam === 'french' ? [] : e.links,
  }));
  const { files: packs, parts, forms } = encodePacks(entries, langs, { source: SOURCE.name, sourceDate, licence: SOURCE.licence });
  const build = createHash('sha256').update(JSON.stringify([packs, parts, forms])).digest('hex').slice(0, 10);
  const index: PackIndex = { format: FORMAT, build, sourceDate, packs: [] };
  for (const pack of packs) {
    pack.build = build;
    const text = `(self.__dict=self.__dict||[]).push(${JSON.stringify([pack.lang, pack])});\n`;
    files.set(`${dir}/${pack.lang}.js`, text);
    const words = pack.lang === PIVOT ? list.map((e) => e.w) : list.flatMap((e) => e.links.filter(([l]) => l === pack.lang).map(([, , w]) => w));
    index.packs.push({ lang: pack.lang, words: new Set(words).size, bytes: text.length, parts: pack.lang === PIVOT ? parts.length : 0, ...(UNREVIEWED.includes(pack.lang) && { unreviewed: true }) });
  }
  files.set(`${dir}/${FORMS}.js`, `(self.__dict=self.__dict||[]).push(${JSON.stringify([FORMS, { build, forms }])});\n`);
  let details = 0;
  parts.forEach((part, i) => {
    const text = `(self.__dict=self.__dict||[]).push(${JSON.stringify([partName(i), { build, blocks: part }])});\n`;
    files.set(`${dir}/${partName(i)}.js`, text);
    details += text.length;
  });
  files.set(`${dir}/index.js`, `(self.__dict=self.__dict||[]).push(["index",${JSON.stringify(index)}]);\n`);
  console.log(dir, build, index.packs.map((p) => `${p.lang}: ${p.words} words, ${(p.bytes / 1e6).toFixed(2)} MB`).join(' | '), `| definitions: ${parts.length} files, ${(details / 1e6).toFixed(2)} MB | forms: ${(forms.length / 1e6).toFixed(2)} MB`);
}

const threshold = items.map((e) => e.n).sort((a, b) => b - a)[Math.min(CORE_WORDS, items.length) - 1]!;
makePacks(items, `${OUT}/full`);
makePacks(items.filter((e) => e.n >= threshold || isLocal(e)), `${OUT}/core`);
makePacks(items.filter((e) => e.links.some(([l]) => !UNREVIEWED.includes(l))), `${OUT}/exam-bilingual`, 'bilingual');
// Proper nouns are encyclopedic content (EXAM-7).
makePacks(items.filter((e) => e.p !== 'name'), `${OUT}/exam-french`, 'french');
rmSync(OUT, { recursive: true, force: true });
for (const dir of ['full', 'core', 'exam-bilingual', 'exam-french']) mkdirSync(`${OUT}/${dir}`, { recursive: true });
for (const [name, text] of files) writeFileSync(name, text);
saveCache();
console.log(stats);
