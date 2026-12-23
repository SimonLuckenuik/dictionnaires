import { doubleMetaphone } from 'double-metaphone';
import french from 'talisman/phonetics/french/phonetic.js';
import { normalize } from './normalize.ts';

type Rule = [RegExp, string];

const ES: Rule[] = [
  [/ /g, ''],
  [/ch/g, '8'],
  [/h/g, ''],
  [/v|w/g, 'b'],
  [/ll/g, 'y'],
  [/gu(?=[ei])/g, 'G'],
  [/[gx](?=[ei])/g, 'j'],
  [/G/g, 'g'],
  [/c(?=[eiy])|z/g, 's'],
  [/qu|c|q/g, 'k'],
  [/x/g, 'ks'],
  [/y$/g, 'i'],
  [/(.)\1+/g, '$1'],
];

const AR: Rule[] = [
  [/ /g, ''],
  [/ص|ث/g, 'س'],
  [/ض/g, 'د'],
  [/ط/g, 'ت'],
  [/ظ|ذ/g, 'ز'],
  [/ح/g, 'ه'],
  [/ق/g, 'ك'],
  [/ه$/g, ''],
];

// Letters that Dari speakers pronounce the same.
const PRS: Rule[] = [
  [/ /g, ''],
  [/ص|ث/g, 'س'],
  [/ض|ظ|ذ/g, 'ز'],
  [/ط/g, 'ت'],
  [/ح/g, 'ه'],
  [/ه$/g, 'ا'],
];

const RULES: Record<string, Rule[]> = { es: ES, ar: AR, prs: PRS };

const LIBRARY: Record<string, (word: string) => string> = {
  fr: typeof french === 'function' ? french : (french as { default: (word: string) => string }).default,
  en: (word) => doubleMetaphone(word)[0],
};

/** Approximate pronunciation key, so words that sound alike in `lang` share a key. */
export function phonetic(text: string, lang: string): string {
  let s = normalize(text);
  const library = LIBRARY[lang];
  if (library)
    return s
      .split(' ')
      .map((w) => (/[a-z]/.test(w) ? library(w) : w))
      .join('');
  for (const [re, to] of RULES[lang] ?? []) s = s.replace(re, to);
  return s;
}
