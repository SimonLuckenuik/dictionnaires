import { createContext, useContext } from 'react';
import ar from './ar.json';
import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import { TRIAL_LANGS, TRIAL_TEXTS } from './trial.ts';

export type Key = keyof typeof fr;
const TEXTS: Record<string, Record<Key, string>> = { fr, en, es, ar, ...TRIAL_TEXTS };

/** Name of each language in that language, so that its speakers recognize it. */
const OWN_NAMES: Record<string, string> = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  ar: 'العربية',
  prs: 'دری',
  zh: '中文',
  pt: 'Português',
  ru: 'Русский',
  fa: 'فارسی',
  ro: 'Română',
  uk: 'Українська',
  vi: 'Tiếng Việt',
};

export const ownName = (lang: string) => OWN_NAMES[lang] ?? lang;

/** Interface languages and the locale given to React Aria. */
export const UI_LANGS: Record<string, { locale: string }> = {
  fr: { locale: 'fr-CA' },
  en: { locale: 'en-US' },
  es: { locale: 'es-ES' },
  ar: { locale: 'ar-AE' },
  ...TRIAL_LANGS,
};
export const isTrial = (ui: string) => ui in TRIAL_LANGS;

export type Translate = (key: Key, vars?: Record<string, string | number>) => string;

export function translator(lang: string): Translate {
  const texts = TEXTS[lang] ?? fr;
  return (key, vars) => texts[key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars?.[name] ?? ''));
}

/** Text for keys built from dictionary data, or '' when there is none. */
export function optional(t: Translate, key: string): string {
  return key in fr ? t(key as Key) : '';
}

/**
 * Name of a language for menus: in the interface language, then in French and in the language itself,
 * without repeats. In English, Spanish is "Spanish (espagnol, Español)". Anyone can find their way back.
 */
export function languageName(t: Translate, lang: string): string {
  const key = `lang.${lang}`;
  const names = [optional(t, key) || OWN_NAMES[lang] || lang, optional(translator('fr'), key), OWN_NAMES[lang] ?? ''];
  const seen = new Set<string>();
  const [first, ...others] = names.filter((n) => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()));
  // Isolation marks keep the parentheses in place when directions are mixed.
  const isolate = (n: string) => `\u2068${n}\u2069`;
  return others.length ? `${isolate(first!)} (${others.map(isolate).join(', ')})` : first!;
}

export const TextContext = createContext<Translate>(translator('fr'));
export const useText = () => useContext(TextContext);

const RTL = new Set(['ar', 'he', 'fa', 'prs', 'ps', 'ur']);
export const dirOf = (lang: string) => (RTL.has(lang) ? 'rtl' : 'ltr');
