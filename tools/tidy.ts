import { Converter } from 'opencc-js';
import { pinyin } from 'pinyin-pro';
import { normalize } from '../src/core/normalize.ts';

/** Cleans up the words of the source and prepares other ways of typing them. */

/** Every word must contain at least one letter of its own script: the source has some romanized words. */
const SCRIPT: Record<string, RegExp> = {
  zh: /\p{Script=Han}/u,
  ru: /\p{Script=Cyrillic}/u,
  uk: /\p{Script=Cyrillic}/u,
  fa: /^[^a-z]*\p{Script=Arabic}[^a-z]*$/iu,
  pt: /\p{Script=Latin}/u,
  ro: /\p{Script=Latin}/u,
  vi: /\p{Script=Latin}/u,
};

const toSimplified = Converter({ from: 't', to: 'cn' });
const toTraditional = (['t', 'tw', 'hk'] as const).map((to) => Converter({ from: 'cn', to }));

// Latin letters typed by mistake inside Cyrillic words look right but cannot be found.
const LOOKALIKE: Record<string, string> = { a: 'а', c: 'с', e: 'е', i: 'і', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у' };
const cyrillic = (word: string) =>
  word
    // Stress marks are for learners and are not part of the spelling.
    .normalize('NFD')
    .replace(/\u0301/g, '')
    .normalize('NFC')
    .replace(/[\p{L}]+/gu, (part) => (/\p{Script=Cyrillic}/u.test(part) ? part.replace(/[aceikmoptxy]/g, (c) => LOOKALIKE[c]!) : part));

const TIDY: Record<string, (word: string) => string> = {
  // The same word may be given in both scripts: keep one, and search finds the other (see otherSpellings).
  zh: (w) => {
    const plain = w.replace(/\s*\([\p{Script=Latin}\s]+\)$/u, '');
    return /\s\p{Script=Latin}/u.test(plain) ? '' : toSimplified(plain);
  },
  ru: cyrillic,
  uk: cyrillic,
  fa: (w) => w.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک'),
  ro: (w) => w.replace(/ş/g, 'ș').replace(/ţ/g, 'ț').replace(/Ş/g, 'Ș').replace(/Ţ/g, 'Ț'),
};

/** The word as it should be shown, or '' when it is unusable. */
export function tidy(word: string, lang: string): string {
  const script = SCRIPT[lang];
  if (!script) return word;
  // Notes left by the source, such as "sair (2)" or "防水布 (zh)".
  const plain = word.normalize('NFC').replace(/\s*\((?:\d+|[a-z]{2})\)$/, '').trim();
  const clean = TIDY[lang]?.(plain) ?? plain;
  return script.test(clean) ? clean : '';
}

/** Other ways to type a word, as search keys: for Chinese, pinyin without tones and traditional characters. */
export function otherSpellings(word: string, lang: string): string[] {
  if (lang !== 'zh') return [];
  const han = word.replace(/[^\p{Script=Han}\p{L}\p{N}]/gu, '');
  const sound = pinyin(han, { toneType: 'none', type: 'array', nonZh: 'consecutive' }).join('');
  const own = normalize(word);
  return [...new Set([sound, ...toTraditional.map((f) => f(word))].map((s) => normalize(s).replace(/ /g, '')))].filter((s) => s && s !== own);
}

/** Key for comparing with blocked words. Vietnamese keeps its tones: without them, common words would be blocked too. */
export const blockKey = (word: string, lang: string) => (lang === 'vi' ? word.normalize('NFC').toLowerCase().trim() : normalize(word));
