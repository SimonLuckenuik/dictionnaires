import { useEffect, useState } from 'react';
import { UI_LANGS } from './i18n/index.ts';

export type Theme = 'light' | 'dark' | 'contrast';

export interface Preferences {
  ui: string;
  first: string;
  second: string;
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
  const ui = navigator.languages.map((l) => l.slice(0, 2)).find((l) => l in UI_LANGS) ?? 'fr';
  const defaults: Preferences = { ui, first: 'fr', second: 'en', theme: 'system', size: 100, font: 'default', spacing: false, simple: false, mode: 'normal' };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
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
