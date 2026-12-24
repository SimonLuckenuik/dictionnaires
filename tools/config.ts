export const SOURCE = {
  name: 'Wiktionnaire (French Wiktionary), extracted by Kaikki.org',
  url: 'https://kaikki.org/frwiktionary/raw-wiktextract-data.jsonl.gz',
  licence: 'CC BY-SA 4.0',
};
export const CACHE = 'data-cache';
export const RAW = `${CACHE}/frwiktionary.jsonl.gz`;
export const EXTRACT = `${CACHE}/extract.jsonl`;
export const OUT = 'packs';

/** Languages linked to French, with the source codes to read. See docs/adding-a-language.md. */
export const LANGS: Record<string, string[]> = {
  en: ['en'],
  es: ['es'],
  ar: ['ar'],
  prs: ['prs', 'fa'],
  zh: ['zh', 'cmn'],
  pt: ['pt'],
  ru: ['ru'],
  fa: ['fa', 'pes'],
  ro: ['ro'],
  uk: ['uk'],
  vi: ['vi'],
};

/**
 * Languages that no speaker has checked yet. The app says so, and they are left out of the exam editions,
 * where students must be able to rely on every word.
 */
export const UNREVIEWED = ['prs', 'zh', 'pt', 'ru', 'fa', 'ro', 'uk', 'vi'];

/** Source labels that remove a meaning from the packs (DICT-9). */
export const BLOCKED_TAGS = ['vulgar', 'sexuality', 'offensive', 'slur', 'pornography'];

/** Source labels shown in the app; each needs a "label.<name>" text in src/i18n. */
export const LABELS: Record<string, string> = {
  Québec: 'quebec',
  Canada: 'canada',
  familiar: 'familiar',
  informal: 'familiar',
  colloquial: 'familiar',
  dated: 'dated',
  archaic: 'dated',
  obsolete: 'dated',
  literary: 'literary',
};

/** Entries with these labels are always kept, even if rare or untranslated (DICT-14). */
export const LOCAL_TAGS = ['Québec', 'Canada'];
export const isLocal = (e: Pick<Lemma, 's'>) => e.s.some(([, tags]) => tags.some((t) => LOCAL_TAGS.includes(t)));

/** Words in the reduced vocabulary of the single-file version. */
export const CORE_WORDS = 15000;
export const MAX_PACK_BYTES = 25 * 1024 * 1024;

export interface Lemma {
  w: string;
  p: string;
  g: string;
  i: string;
  /** Meanings: definition and source labels. */
  s: [string, string[]][];
  /** Translations: language, word, meaning text, meaning number. */
  t: [string, string, string, string][];
  /** Number of languages with a translation. */
  n: number;
}
export interface Form {
  f: string;
  of: string[];
}
