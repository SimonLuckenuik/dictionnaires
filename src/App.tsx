import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { I18nProvider } from 'react-aria-components';
import { HistoryButtons } from './components/HistoryButtons.tsx';
import { DisplayBar } from './components/DisplayBar.tsx';
import { Logo } from './components/Logo.tsx';
import { OfflineStatus } from './components/OfflineStatus.tsx';
import { SearchPanel, matchId } from './components/SearchPanel.tsx';
import { SelectField } from './components/SelectField.tsx';
import { Settings } from './components/Settings.tsx';
import { WordEntry } from './components/WordEntry.tsx';
import type { Dictionary, Entry } from './core/dictionary.ts';
import type { PackIndex } from './core/pack.ts';
import { searchAll } from './core/search.ts';
import { edition, exam, loadDictionary, loadForms, loadIndex, PackError } from './data-source/loader.ts';
import { prepareOffline, type OfflineState } from './data-source/offline.ts';
import { keepUpdated } from './data-source/updates.ts';
import { dirOf, languageName, TextContext, translator, UI_LANGS } from './i18n/index.ts';
import { useTrail, type Place } from './history.ts';
import { usePreferences } from './preferences.ts';

export function App() {
  const [prefs, setPrefs] = usePreferences();
  const { ui } = prefs;
  const [first, second] = exam === 'french' ? ['fr', 'fr'] : [prefs.first, prefs.second];
  const t = useMemo(() => translator(ui), [ui]);
  const [index, setIndex] = useState<PackIndex>();
  const [ready, setReady] = useState<{ dictionary: Dictionary; pair: string }>();
  const [error, setError] = useState<PackError['reason']>();
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [offline, setOffline] = useState<OfflineState>();
  const heading = useRef<HTMLHeadingElement>(null);

  const idle = useRef(true);
  useEffect(() => keepUpdated(() => idle.current), []);
  useEffect(() => {
    document.documentElement.lang = ui;
    document.documentElement.dir = dirOf(ui);
    document.title = t('app.title');
  }, [ui, t]);

  const pair = `${first}-${second}`;
  useEffect(() => {
    let current = true;
    setError(undefined);
    Promise.all([loadIndex(), loadDictionary([first, second])]).then(
      ([i, dictionary]) => {
        if (!current) return;
        setIndex(i);
        setReady({ dictionary, pair });
      },
      (e: unknown) => current && setError(e instanceof PackError ? e.reason : 'mismatch'),
    );
    return () => { current = false; };
  }, [first, second, pair, attempt]);

  const dictionary = ready?.pair === pair ? ready.dictionary : undefined;
  // Starts once the dictionary is usable, so that it never slows down the first search.
  const usable = dictionary !== undefined;
  useEffect(() => (usable ? prepareOffline([first, second], setOffline) : undefined), [usable, first, second]);
  const [forms, setForms] = useState(false);
  useEffect(() => {
    if (dictionary && !forms) loadForms(dictionary).then(() => setForms(true), () => {});
  }, [dictionary, forms]);
  const deferred = useDeferredValue(query);
  const matches = useMemo(
    () => (dictionary ? searchAll([...new Set([first, second])].map((l) => dictionary.index(l)), deferred) : []),
    // `forms`: search again once inflected forms are known.
    [dictionary, first, second, deferred, forms],
  );

  // The open word, and its entries once they are read.
  const [open, setOpen] = useState<{ word: string; lang: string }>();
  useEffect(() => {
    idle.current = !query && !open;
  }, [query, open]);
  const [shown, setShown] = useState<{ word: string; lang: string; entries: Entry[] }>();
  const show = (place: Place) => {
    setQuery(place.query);
    setPrefs({ first: place.first, second: place.second });
    setOpen(place.word && place.lang ? { word: place.word, lang: place.lang } : undefined);
    if (!place.word) document.getElementById('search')?.focus();
  };
  const trail = useTrail({ first, second, query: '' }, show);
  useEffect(() => {
    if (!open) setShown(undefined);
    if (!open || !dictionary) return;
    let current = true;
    dictionary.lookup(open.word, open.lang, open.lang === first ? second : first).then(
      (entries) => {
        if (!current) return;
        setShown({ ...open, entries });
      },
      (e: unknown) => current && setError(e instanceof PackError ? e.reason : 'missing'),
    );
    return () => { current = false; };
  }, [open, dictionary, first, second]);

  // Moves keyboard and screen-reader users to the entry, once it is on the page.
  useEffect(() => {
    if (shown) heading.current?.focus();
  }, [shown]);

  const choose = (word: string, lang: string) => {
    trail.visit({ first, second, query, word, lang });
    setOpen({ word, lang });
  };
  const setPair = (a: string, b: string) => {
    trail.visit({ first: a, second: b, query });
    setPrefs({ first: a, second: b });
    setOpen(undefined);
  };
  const clear = () => {
    const empty = { first, second, query: '' };
    trail.reset(empty);
    show(empty);
  };
  const langs = (index?.packs.map((p) => p.lang) ?? [...new Set([first, second])]).map((l): [string, string] => [l, languageName(t, l)]);

  return (
    <I18nProvider locale={UI_LANGS[ui]!.locale}>
      <TextContext.Provider value={t}>
        <a href="#search" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-surface focus:p-3">
          {t('skip')}
        </a>
        <div className="mx-auto max-w-6xl px-4 pb-10">
          <header>
            <div className="flex flex-wrap items-center justify-between gap-3 py-5">
            <h1 className="flex items-center gap-3 text-3xl font-bold text-accent">
              <Logo className="h-11 w-auto" />
              {t('app.title')}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <SelectField
                hideLabel
                label={t('ui.language')}
                value={ui}
                onChange={(v) => setPrefs({ ui: v })}
                options={Object.keys(UI_LANGS).map((l) => [l, languageName(t, l)])}
              />
              <Settings prefs={prefs} onChange={setPrefs} />
            </div>
            </div>
          <DisplayBar prefs={prefs} onChange={setPrefs} />
          </header>
          {exam && (
            <section aria-label={t(`exam.${exam}`)} className="mt-4 rounded-xl border-2 border-accent bg-surface p-3">
              <strong>{t(`exam.${exam}`)}</strong> {t(`exam.${exam}.help`)} {index && t('exam.version', { version: `${__VERSION__}-${index.build}` })}
            </section>
          )}
          <main className="mt-5 grid items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div>
              {exam !== 'french' && <fieldset className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <legend className="sr-only">{t('pair.legend')}</legend>
                <SelectField label={t('pair.first')} value={first} options={langs} onChange={(v) => setPair(v, v === second ? first : second)} />
                <SelectField label={t('pair.second')} value={second} options={langs} onChange={(v) => setPair(v === first ? second : first, v)} />
              </fieldset>}
              {index?.packs.some((p) => p.unreviewed && (p.lang === first || p.lang === second)) && (
                <p role="note" className="mb-5 rounded-xl border-2 border-line bg-surface p-3">
                  {t('unreviewed')}
                </p>
              )}
              {error ? (
                <div role="alert" className="rounded-xl border-2 border-line bg-surface p-4">
                  <p className="mb-3">{t(error === 'mismatch' ? (edition === 'pwa' ? 'error.outdated' : 'error.mismatch') : edition === 'pwa' ? 'error.missing.pwa' : 'error.missing.file')}</p>
                  <button type="button" className="action" onClick={() => (error === 'mismatch' && edition === 'pwa' ? location.reload() : setAttempt((n) => n + 1))}>
                    {t('error.retry')}
                  </button>
                </div>
              ) : (
                <>
                  {!dictionary && (
                    <div className="mb-3 flex items-center gap-3">
                      <p role="status">{t('loading')}</p>
                      <progress aria-label={t('loading')} className="h-3 w-32 accent-accent" />
                    </div>
                  )}
                  <SearchPanel query={query} onQuery={setQuery} matches={matches} selected={open && matchId(open)} onChoose={(m) => choose(m.word, m.lang)} />
                </>
              )}
            </div>
            <div>
            <HistoryButtons canGoBack={trail.canGoBack} canGoForward={trail.canGoForward} onClear={clear} />
            {shown && dictionary ? (
              <WordEntry {...{ ...shown, from: shown.lang, to: shown.lang === first ? second : first, simple: prefs.simple, onChoose: choose, headingRef: heading }} />
            ) : (
              <p className="hidden rounded-2xl border border-dashed border-line p-10 text-center text-muted md:block">{t(exam === 'french' ? 'entry.empty.french' : 'entry.empty')}</p>
            )}
            </div>
          </main>
          <footer className="mt-10 flex flex-col items-center gap-2 text-center text-sm text-muted">
            <OfflineStatus state={offline} />
            {index && (
              <>
                <p className="font-semibold">
                  {t('app.title')} · {t('exam.version', { version: `${__VERSION__}-${index.build}` })}
                </p>
                <p>{t('about', { source: 'Wiktionnaire / Kaikki.org', date: index.sourceDate, licence: 'CC BY-SA 4.0' })}</p>
              </>
            )}
          </footer>
        </div>
      </TextContext.Provider>
    </I18nProvider>
  );
}
