import { BLOCK, GENDERS, PART, PIVOT, uncode, unpack, type Details, type LangData, type PackFile, type PivotData } from './pack.ts';
import { WordIndex } from './search.ts';

export interface Meaning {
  /** French definition; empty when the source does not say which meaning applies. */
  gloss: string;
  labels: string[];
  translations: string[];
  /** French words that link the two languages, for looked-up words that are not French. */
  via: string[];
}

export interface Entry {
  pos: string;
  gender: string;
  ipa: string;
  meanings: Meaning[];
}

/** Position of the first item not smaller than `value` in a sorted list. */
function lowerBound<T>(list: ArrayLike<T>, value: T): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]! < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Finds all "form<tab>number" lines for a form in sorted text, without splitting it. */
export function findLines(text: string, form: string): number[] {
  const key = `${form}\t`;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const start = text.lastIndexOf('\n', mid - 1) + 1;
    const end = text.indexOf('\n', mid);
    if (text.slice(start, text.indexOf('\t', start) + 1) < key) lo = end < 0 ? text.length : end + 1;
    else hi = start;
  }
  const out: number[] = [];
  while (text.startsWith(key, lo)) {
    const end = text.indexOf('\n', lo);
    out.push(Number(text.slice(lo + key.length, end < 0 ? undefined : end)));
    if (end < 0) break;
    lo = end + 1;
  }
  return out;
}

/** Links between a language and French entries. */
class Links {
  readonly words: string[];
  readonly entry: Int32Array;
  readonly sense: Int16Array;
  readonly word: Int32Array;
  /** Link numbers grouped by word: those of word w are order[start[w]] to order[start[w + 1]]. */
  private start: Int32Array;
  private order: Int32Array;

  constructor(words: string[], links: number[]) {
    const n = links.length / 3;
    this.words = words;
    this.entry = new Int32Array(n);
    this.sense = new Int16Array(n);
    this.word = new Int32Array(n);
    this.start = new Int32Array(words.length + 2);
    this.order = new Int32Array(n);
    let entry = 0;
    for (let i = 0; i < n; i++) {
      this.entry[i] = entry += links[i * 3]!;
      this.sense[i] = links[i * 3 + 1]! - 1;
      this.word[i] = links[i * 3 + 2]!;
      this.start[this.word[i]! + 2]!++;
    }
    for (let w = 1; w < this.start.length; w++) this.start[w]! += this.start[w - 1]!;
    for (let i = 0; i < n; i++) this.order[this.start[this.word[i]! + 1]!++] = i;
  }

  ofWord(word: string): number[] {
    const w = lowerBound(this.words, word);
    return this.words[w] === word ? [...this.order.subarray(this.start[w]!, this.start[w + 1]!)] : [];
  }

  /** Translations of a French entry, by meaning number (-1 when unknown). */
  ofEntry(entry: number): Map<number, string[]> {
    const out = new Map<number, string[]>();
    for (let i = lowerBound(this.entry, entry); this.entry[i] === entry; i++) push(out, this.sense[i]!, this.words[this.word[i]!]!);
    return out;
  }
}

/** Reads one file of definitions. */
export type PartReader = (part: number) => Promise<string[]>;

/** Joins the pivot pack with other language packs and answers lookups between any two of them. */
export class Dictionary {
  readonly build: string;
  private data: PivotData;
  private formLines = '';
  private words: string[];
  private readPart: PartReader;
  private parts = new Map<number, Promise<string[]>>();
  private opened = new Map<number, Promise<Details[]>>();
  private links = new Map<string, Links>();
  private indexes = new Map<string, WordIndex>();

  private constructor(file: PackFile, data: PivotData, readPart: PartReader) {
    this.build = file.build;
    this.readPart = readPart;
    this.data = data;
    this.words = data.words.split('\n');
    const ph = data.ph.split('\n');
    // Entries with the same spelling follow each other: search sees each spelling once.
    const words: string[] = [];
    const keys: string[] = [];
    const pop: number[] = [];
    const position = new Int32Array(this.words.length);
    this.words.forEach((w, i) => {
      if (i && w === this.words[i - 1]) pop[pop.length - 1] = Math.max(pop.at(-1)!, this.pop(i));
      else {
        words.push(w);
        keys.push(ph[i]!);
        pop.push(this.pop(i));
      }
      position[i] = words.length - 1;
    });
    const forms = (form: string) => [...new Set(findLines(this.formLines, form).map((e) => position[e]!))];
    this.indexes.set(PIVOT, new WordIndex(PIVOT, words, keys, pop, forms));
  }

  static async open(file: PackFile, readPart: PartReader): Promise<Dictionary> {
    return new Dictionary(file, await unpack<PivotData>(file.data), readPart);
  }

  /** Inflected forms come after opening, because they are large and search works without them. */
  async addForms(packed: string): Promise<void> {
    this.formLines = await unpack<string>(packed);
  }

  async add(file: PackFile): Promise<void> {
    if (file.build !== this.build) throw new Error('mismatch');
    const data = await unpack<LangData>(file.data);
    const words = data.words.split('\n');
    const links = new Links(words, data.links);
    const pop = new Uint16Array(words.length);
    links.word.forEach((w, i) => (pop[w] = Math.max(pop[w]!, this.pop(links.entry[i]!))));
    this.links.set(file.lang, links);
    this.indexes.set(file.lang, new WordIndex(file.lang, words, data.ph.split('\n'), pop, undefined, data.alt?.split('\n')));
  }

  has(lang: string): boolean {
    return this.indexes.has(lang);
  }

  index(lang: string): WordIndex {
    return this.indexes.get(lang)!;
  }

  async lookup(word: string, from: string, to: string): Promise<Entry[]> {
    return from === PIVOT ? this.fromPivot(word, to) : this.toOther(word, from, to);
  }

  /** Whether a French word is only a proper noun (EXAM-7). */
  isProperNoun(word: string): boolean {
    const start = lowerBound(this.words, word);
    for (let e = start; this.words[e] === word; e++) if (this.pos(e) !== 'name') return false;
    return this.words[start] === word;
  }

  private pop(entry: number): number {
    return uncode(this.data.pop, entry);
  }

  private pos(entry: number): string {
    return this.data.posNames[uncode(this.data.pos, entry)]!;
  }

  async details(entry: number): Promise<Details> {
    const b = Math.floor(entry / BLOCK);
    let block = this.opened.get(b);
    if (!block) {
      block = this.part(Math.floor(b / PART)).then((blocks) => unpack<Details[]>(blocks[b % PART]!));
      this.opened.set(b, block);
      block.catch(() => this.opened.delete(b));
    }
    return (await block)[entry % BLOCK]!;
  }

  private part(n: number): Promise<string[]> {
    let part = this.parts.get(n);
    if (!part) {
      part = this.readPart(n);
      this.parts.set(n, part);
      part.catch(() => this.parts.delete(n));
    }
    return part;
  }

  private async fromPivot(word: string, to: string): Promise<Entry[]> {
    const entries: Entry[] = [];
    for (let e = lowerBound(this.words, word); this.words[e] === word; e++) {
      const [ipa, senses] = await this.details(e);
      const tr = this.links.get(to)?.ofEntry(e) ?? new Map<number, string[]>();
      const meanings: Meaning[] = senses.map(([gloss, labels], s) => ({ gloss, labels: labels ?? [], translations: tr.get(s) ?? [], via: [] }));
      const unknown = tr.get(-1);
      if (unknown) meanings.push({ gloss: '', labels: [], translations: unknown, via: [] });
      entries.push({ pos: this.pos(e), gender: GENDERS[uncode(this.data.gender, e)]!, ipa, meanings });
    }
    return entries.sort((a, b) => count(b) - count(a));
  }

  private async toOther(word: string, from: string, to: string): Promise<Entry[]> {
    const links = this.links.get(from)!;
    const other = this.links.get(to);
    const byPos = new Map<string, Meaning[]>();
    const sorted = links.ofWord(word).sort((a, b) => this.pop(links.entry[b]!) - this.pop(links.entry[a]!));
    const details = await Promise.all(sorted.map((i) => this.details(links.entry[i]!)));
    sorted.forEach((i, k) => {
      const e = links.entry[i]!;
      const s = links.sense[i]!;
      const french = this.words[e]!;
      const [gloss, labels] = s < 0 ? [''] : details[k]![1][s]!;
      // Going through French is only safe when the meaning is known.
      const translations = to === PIVOT ? [french] : s < 0 ? [] : (other?.ofEntry(e).get(s) ?? []);
      if (translations.length) push(byPos, this.pos(e), { gloss, labels: labels ?? [], translations, via: to === PIVOT ? [] : [french] });
    });
    return [...byPos].map(([pos, meanings]) => ({ pos, gender: '', ipa: '', meanings }));
  }
}

function count(e: Entry): number {
  return e.meanings.reduce((n, m) => n + m.translations.length, 0);
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}
