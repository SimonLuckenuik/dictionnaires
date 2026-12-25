import { useEffect, useState } from 'react';
import { deviceLanguages } from './i18n/device.ts';
import { UI_LANGS } from './i18n/index.ts';

export type Theme = 'light' | 'dark' | 'contrast';

export interface Preferences {
  ui: string;
  first: string;
  second: string;
  /** The user chose the dictionaries: they no longer follow the interface language. */
  picked: boolean;
  /** 'system' until the user chooses a theme. */
  theme: 'system' | Theme;
  size: number;
  font: 'default' | 'wide' | 'hand';
  spacing: boolean;
  simple: boolean;
  /** Practice with the rules of an exam. Ignored in the exam editions. */
  mode: 'normal' | 'bilingual' | 'french';
}

const KEY = 'dictionary-preferences';

function initial(): Preferences {
  const device = deviceLanguages().filter((l) => l in UI_LANGS);
  const ui = device[0] ?? 'fr';
  const second = device.find((l) => l !== 'fr') ?? 'en';
  const defaults: Preferences = { ui, first: 'fr', second, picked: false, theme: 'system', size: 100, font: 'default', spacing: false, simple: false, mode: 'normal' };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Preferences>;
    // Before `picked` existed, only a choice could give something other than French and English.
    const picked = saved.picked ?? !!(saved.second && (saved.second !== 'en' || (saved.first ?? 'fr') !== 'fr'));
    const prefs = { ...defaults, ...saved, picked };
    // Files opened from a folder share their storage, and the exam editions have fewer languages.
    if (!(prefs.ui in UI_LANGS)) prefs.ui = ui;
    if (!(prefs.first in UI_LANGS) || !(prefs.second in UI_LANGS)) Object.assign(prefs, { first: 'fr', second });
    return prefs;
  } catch {
    return defaults;
  }
}

const DARK = matchMedia('(prefers-color-scheme: dark)');
const CONTRAST = matchMedia('(prefers-contrast: more)');
const deviceTheme = (): Theme => (CONTRAST.matches ? 'contrast' : DARK.matches ? 'dark' : 'light');

/** The theme on screen: the user's choice, or else the one that suits the device. */
function useTheme(chosen: Preferences['theme']): Theme {
  const [device, setDevice] = useState(deviceTheme);
  useEffect(() => {
    const update = () => setDevice(deviceTheme());
    for (const query of [DARK, CONTRAST]) query.addEventListener('change', update);
    return () => {
      for (const query of [DARK, CONTRAST]) query.removeEventListener('change', update);
    };
  }, []);
  return chosen === 'system' ? device : chosen;
}

/** Preferences, applied to the page and remembered when the browser allows storage. */
export function usePreferences() {
  const [prefs, setPrefs] = useState(initial);
  const theme = useTheme(prefs.theme);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      // Storage can be blocked, for example on some file:// pages.
    }
    const { dataset, style } = document.documentElement;
    dataset.theme = theme;
    dataset.font = prefs.font;
    dataset.spacing = String(prefs.spacing);
    style.fontSize = `${prefs.size}%`;
  }, [prefs, theme]);
  return [prefs, (change: Partial<Preferences>) => setPrefs((p) => ({ ...p, ...change })), theme] as const;
}
