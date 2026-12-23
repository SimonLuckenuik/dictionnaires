import { createContext, useContext } from 'react';
import ar from './ar.json';
import en from './en.json';
import es from './es.json';
import fr from './fr.json';

export type Key = keyof typeof fr;
const TEXTS: Record<string, Record<Key, string>> = { fr, en, es, ar };

/** Interface languages: own name and the locale given to React Aria. */
export const UI_LANGS: Record<string, { name: string; locale: string }> = {
  fr: { name: 'Français', locale: 'fr-CA' },
  en: { name: 'English', locale: 'en-US' },
  es: { name: 'Español', locale: 'es-ES' },
  ar: { name: 'العربية', locale: 'ar-AE' },
};

export type Translate = (key: Key, vars?: Record<string, string | number>) => string;

export function translator(lang: string): Translate {
  const texts = TEXTS[lang] ?? fr;
  return (key, vars) => texts[key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars?.[name] ?? ''));
}

/** Text for keys built from dictionary data, or '' when there is none. */
export function optional(t: Translate, key: string): string {
  return key in fr ? t(key as Key) : '';
}

export const TextContext = createContext<Translate>(translator('fr'));
export const useText = () => useContext(TextContext);

const RTL = new Set(['ar', 'he', 'fa', 'prs', 'ps', 'ur']);
export const dirOf = (lang: string) => (RTL.has(lang) ? 'rtl' : 'ltr');
