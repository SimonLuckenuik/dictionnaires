import { bitCount, distance, letterMask } from './distance.ts';
import { normalize } from './normalize.ts';
import { phonetic } from './phonetic.ts';

export type MatchKind = 'exact' | 'form' | 'prefix' | 'close';

export interface Match {
  lang: string;
  word: string;
  kind: MatchKind;
  /** Lower is better, comparable only within one kind. */
  cost: number;
}

const POP_WEIGHT = 0.45;

/** Very rare words are kept but come after others, so that they do not crowd out what a child means. */
const RARE = 5;
const RARE_COST = 0.4;
const COMMON = 20;

/** Cost of matching by sound only. Higher for English, whose keys ignore vowels and so match more loosely. */
const SOUND_COST: Record<string, number> = { en: 0.6 };

/** Other spellings, such as pinyin, come after the words of the other language that are written that way. */
const ALT_COST = 1;

function allowedErrors(length: number): number {
  return length < 3 ? 0 : length < 5 ? 1 : length < 8 ? 2 : 3;
}

/** Searchable word list of one language. */
export class WordIndex {
  readonly lang: string;
  readonly words: string[];
  private norm: string[];
  private ph: string[];
  private pop: ArrayLike<number>;
  private bonus: Float32Array;
  // Number columns let the search skip most words without reading their text.
  private first: Uint16Array;
  private length: Uint8Array;
  private mask: Int32Array;
  private phLength: Uint8Array;
  private phMask: Int32Array;
  private findForms: (form: string) => number[];
  private alt: string[] | undefined;

  /**
   * `findForms` gives the positions of the base words of a normalized inflected form.
   * `alt` holds other search keys of each word, separated by spaces.
   */
  constructor(lang: string, words: string[], ph: string[], pop: ArrayLike<number>, findForms: (form: string) => number[] = () => [], alt?: string[]) {
    const n = words.length;
    this.lang = lang;
    this.words = words;
    this.ph = ph;
    this.pop = pop;
    this.findForms = findForms;
    this.alt = alt;
    this.norm = new Array<string>(n);
    this.bonus = new Float32Array(n);
    this.first = new Uint16Array(n);
    this.length = new Uint8Array(n);
    this.mask = new Int32Array(n);
    this.phLength = new Uint8Array(n);
    this.phMask = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const norm = (this.norm[i] = normalize(words[i]!));
      const key = ph[i]!;
      this.bonus[i] = Math.log10(1 + pop[i]!) * POP_WEIGHT - (pop[i]! < RARE ? RARE_COST : 0);
      this.first[i] = norm.charCodeAt(0) || 0;
      this.length[i] = Math.min(norm.length, 255);
      this.mask[i] = letterMask(norm);
      this.phLength[i] = Math.min(key.length, 255);
      this.phMask[i] = letterMask(key);
    }
  }

  search(query: string): Match[] {
    const q = normalize(query);
    if (!q) return [];
    const raw = query.trim().normalize('NFC').toLowerCase();
    const exact: Match[] = [];
    const prefix: Match[] = [];
    const seen = new Set<number>();
    const first = q.charCodeAt(0);
    for (let i = 0; i < this.words.length; i++) {
      if (this.first[i] !== first || this.length[i]! < q.length || !this.norm[i]!.startsWith(q)) continue;
      seen.add(i);
      if (this.norm[i]!.length === q.length) exact.push(this.match(i, 'exact', this.words[i]!.toLowerCase() === raw ? 0 : 2));
      else prefix.push(this.match(i, 'prefix', 0.3 + Math.min(this.length[i]! - q.length, 12) * 0.06));
    }
    this.searchAlt(q, seen, exact, prefix);
    const bases = this.findForms(q).filter((i) => this.norm[i] !== q);
    const forms = bases.map((i) => this.match(i, 'form', 0));
    const sure = [...bases, ...[...seen].filter((i) => this.norm[i] === q)];
    // A correctly typed common word needs no corrections; a rare one may well be a mistake.
    const common = sure.some((i) => this.pop[i]! >= COMMON);
    return [...exact, ...forms, ...prefix, ...this.close(q, seen, common)];
  }

  /** Adds words whose other spellings start with the query, typed with or without spaces and tone numbers. */
  private searchAlt(query: string, seen: Set<number>, exact: Match[], prefix: Match[]): void {
    const q = query.replace(/[ 1-5]/g, '').replace(/v/g, 'u');
    if (!this.alt || !q) return;
    for (let i = 0; i < this.alt.length; i++) {
      if (seen.has(i) || !this.alt[i]!.includes(q)) continue;
      const key = this.alt[i]!.split(' ').filter((k) => k.startsWith(q)).sort((a, b) => a.length - b.length)[0];
      if (key === undefined) continue;
      seen.add(i);
      if (key === q) exact.push(this.match(i, 'exact', ALT_COST));
      else prefix.push(this.match(i, 'prefix', ALT_COST + Math.min(key.length - q.length, 12) * 0.06));
    }
  }

  private match(i: number, kind: MatchKind, cost: number): Match {
    return { lang: this.lang, word: this.words[i]!, kind, cost: cost - this.bonus[i]! };
  }

  /** Misspellings; when the query is itself a word, only common words that sound the same. */
  private close(q: string, seen: Set<number>, soundOnly: boolean): Match[] {
    const max = allowedErrors(q.length);
    if (!max) return [];
    const out: Match[] = [];
    const mask = letterMask(q);
    const ph = phonetic(q, this.lang);
    const phMask = letterMask(ph);
    const phMax = !soundOnly && ph.length > 3 ? 1 : 0;
    const sound = SOUND_COST[this.lang] ?? 0.4;
    const partial = q.length > 3 && seen.size === 0;
    const first = q.charCodeAt(0);
    for (let i = 0; i < this.words.length; i++) {
      const length = this.length[i]!;
      const bySpelling = !soundOnly && Math.abs(length - q.length) <= max && bitCount(mask ^ this.mask[i]!) <= 2 * max;
      const bySound = ph !== '' && Math.abs(this.phLength[i]! - ph.length) <= phMax && bitCount(phMask ^ this.phMask[i]!) <= 2 * phMax;
      const byStart = partial && this.first[i] === first && length > q.length + 1;
      if (!(bySpelling || bySound || byStart) || seen.has(i)) continue;
      const w = this.norm[i]!;
      let cost = 99;
      if (bySpelling) {
        const d = distance(q, w, max);
        if (d <= max) cost = d + (this.first[i] === first ? 0 : 0.3);
      }
      if (bySound) {
        const p = this.ph[i]!;
        const d = p === ph ? 0 : phMax ? distance(ph, p, phMax) : 9;
        if (d <= phMax) cost = Math.min(cost, sound + d * 1.2 + distance(q, w, 6) * 0.2);
      }
      if (cost === 99 && byStart && distance(q, w.slice(0, q.length), 1) <= 1) cost = 2 + Math.min(length - q.length, 12) * 0.06;
      if (cost < 99) out.push(this.match(i, 'close', cost));
    }
    return soundOnly ? out.filter((m) => m.cost < 0.4) : out;
  }
}

/** Searches several languages and returns one ranked list. */
export function searchAll(indexes: WordIndex[], query: string, limit = 12): Match[] {
  const all = indexes.map((index) => index.search(query));
  const pick = (kind: MatchKind) =>
    all.flatMap((list) => list.filter((m) => m.kind === kind)).sort((a, b) => a.cost - b.cost);
  const sure = [...pick('exact'), ...pick('form')];
  // A real word may still be a mistake (rite/write), so common sound-alikes come right after it.
  const rest = sure.length
    ? [...pick('close').slice(0, 3), ...pick('prefix')]
    : [...pick('prefix'), ...pick('close')].sort((a, b) => a.cost - b.cost);
  const known = new Set<string>();
  const result: Match[] = [];
  for (const m of [...sure, ...rest]) {
    const id = `${m.lang}:${m.word}`;
    if (known.has(id)) continue;
    known.add(id);
    if (result.push(m) === limit) break;
  }
  return result;
}
