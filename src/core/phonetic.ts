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

const FA: Rule[] = [
  [/ /g, ''],
  [/ص|ث/g, 'س'],
  [/ض|ظ|ذ/g, 'ز'],
  [/ط/g, 'ت'],
  [/ح/g, 'ه'],
  [/ق/g, 'غ'],
];

// Pinyin; many speakers do not tell these sounds apart.
const ZH: Rule[] = [
  [/[ 1-5]/g, ''],
  [/v/g, 'u'],
  [/([zcs])h/g, '$1'],
  [/ng/g, 'n'],
];

const PT: Rule[] = [
  [/ /g, ''],
  [/ch|sh/g, 'x'],
  [/ph/g, 'f'],
  [/lh/g, 'L'],
  [/nh/g, 'N'],
  [/h/g, ''],
  [/gu(?=[ei])/g, 'G'],
  [/g(?=[ei])/g, 'j'],
  [/G/g, 'g'],
  [/ss|sc(?=[ei])|c(?=[ei])|z/g, 's'],
  [/qu|c|q/g, 'k'],
  [/ou/g, 'o'],
  [/ei/g, 'e'],
  [/y/g, 'i'],
  [/w/g, 'v'],
  [/o$/g, 'u'],
  [/(.)\1+/g, '$1'],
];

const RO: Rule[] = [
  [/ /g, ''],
  [/ch(?=[ei])|q/g, 'k'],
  [/gh(?=[ei])/g, 'g'],
  [/c(?![ei])/g, 'k'],
  [/x/g, 'ks'],
  [/y/g, 'i'],
  [/w/g, 'v'],
  [/(.)\1+/g, '$1'],
];

// Unstressed vowels sound alike, and final consonants lose their voice.
const RU: Rule[] = [
  [/[ ъь]/g, ''],
  [/тс|дс/g, 'ц'],
  [/сч|зч|щ/g, 'ш'],
  [/о/g, 'а'],
  [/[еэяы]/g, 'и'],
  [/б(?=$|[пткшсфхц])/g, 'п'],
  [/в(?=$|[пткшсфхц])/g, 'ф'],
  [/г(?=$|[пткшсфхц])/g, 'к'],
  [/д(?=$|[пткшсфхц])/g, 'т'],
  [/ж(?=$|[пткшсфхц])/g, 'ш'],
  [/з(?=$|[пткшсфхц])/g, 'с'],
  [/(.)\1+/g, '$1'],
];

const UK: Rule[] = [
  [/[ ь]/g, ''],
  [/щ/g, 'шч'],
  [/[еи]/g, 'е'],
  [/(.)\1+/g, '$1'],
];

// Letters that sound the same in the north or in the south.
const VI: Rule[] = [
  [/ /g, ''],
  [/ngh/g, 'ng'],
  [/gh/g, 'g'],
  [/tr/g, 'ch'],
  [/gi|r/g, 'd'],
  [/x/g, 's'],
  [/[kq]/g, 'c'],
  [/ph/g, 'f'],
  [/y/g, 'i'],
];

const RULES: Record<string, Rule[]> = { es: ES, ar: AR, prs: PRS, fa: FA, zh: ZH, pt: PT, ro: RO, ru: RU, uk: UK, vi: VI };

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
