import { useEffect, useState } from 'react';
import { UI_LANGS } from './i18n/index.ts';

export interface Preferences {
  ui: string;
  first: string;
  second: string;
  theme: 'system' | 'light' | 'dark' | 'contrast';
  size: number;
  font: 'default' | 'wide' | 'hand';
  spacing: boolean;
  simple: boolean;
}

const KEY = 'dictionary-preferences';

function initial(): Preferences {
  const ui = navigator.languages.map((l) => l.slice(0, 2)).find((l) => l in UI_LANGS) ?? 'fr';
  const defaults: Preferences = { ui, first: 'fr', second: 'en', theme: 'system', size: 100, font: 'default', spacing: false, simple: false };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return defaults;
  }
}

/** Preferences, applied to the page and remembered when the browser allows storage. */
export function usePreferences() {
  const [prefs, setPrefs] = useState(initial);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      // Storage can be blocked, for example on some file:// pages.
    }
    const { dataset, style } = document.documentElement;
    dataset.theme = prefs.theme;
    dataset.font = prefs.font;
    dataset.spacing = String(prefs.spacing);
    style.fontSize = `${prefs.size}%`;
  }, [prefs]);
  return [prefs, (change: Partial<Preferences>) => setPrefs((p) => ({ ...p, ...change }))] as const;
}
