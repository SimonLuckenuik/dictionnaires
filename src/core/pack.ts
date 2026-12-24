export const FORMAT = 2;

/** The language every other pack links to. */
export const PIVOT = 'fr';

export interface PackIndex {
  format: number;
  build: string;
  sourceDate: string;
  /** `parts` is the number of definition files, named by partName. Only the pivot pack has them. */
  packs: { lang: string; words: number; bytes: number; parts: number; unreviewed?: true }[];
}

/**
 * What a pack file holds: everything needed for searching. Definitions are in separate part files,
 * read only when a word is opened, so that starting is fast on slow devices. Each part file is a list
 * of PART blocks, and each block is a packed Details[] of BLOCK entries.
 */
export interface PackFile {
  format: number;
  build: string;
  lang: string;
  source: string;
  sourceDate: string;
  licence: string;
  /** Packed PivotData or LangData. */
  data: string;
}

/** Columns are joined with line breaks: much faster to unpack than JSON arrays. */
interface WordData {
  /** Sorted, so words are found by binary search. */
  words: string;
  /** Phonetic key of each word. */
  ph: string;
}

/** One item per dictionary entry; a spelling may appear more than once. */
export interface PivotData extends WordData {
  /** Distinct parts of speech; `pos` holds one character per entry, '0' + position in this list. */
  posNames: string[];
  pos: string;
  /** One character per entry: 0 none, 1 masculine, 2 feminine, 3 both. */
  gender: string;
  /** Commonness, one character per entry: '0' + number of languages the entry is translated into. */
  pop: string;
}

export interface LangData extends WordData {
  /** Triples: pivot entry (as a difference from the previous one), sense number + 1 or 0 if unknown, word. */
  links: number[];
  /** For languages typed in several ways: other search keys of each word, separated by spaces. */
  alt?: string;
}

export type Sense = [gloss: string, labels?: string[]];
export type Details = [ipa: string, senses: Sense[]];

export const BLOCK = 256;
export const PART = 64;
export const partName = (part: number) => `${PIVOT}-${part}`;
/** File with the packed inflected forms: lines "normalized form<tab>entry", sorted and searched as text. */
export const FORMS = `${PIVOT}-forms`;
/** Every file of a language. */
export const filesOf = (p: { lang: string; parts: number }) =>
  p.lang === PIVOT ? [PIVOT, FORMS, ...Array.from({ length: p.parts }, (_, i) => partName(i))] : [p.lang];
export const GENDERS = ['', 'm', 'f', 'mf'];
export const code = (n: number) => String.fromCharCode(48 + n);
export const uncode = (s: string, i: number) => s.charCodeAt(i) - 48;

/** Unpacks base64 text holding gzipped JSON. */
export async function unpack<T>(base64: string): Promise<T> {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text()) as T;
}
