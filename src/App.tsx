import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { I18nProvider } from 'react-aria-components';
import { Logo } from './components/Logo.tsx';
import { OfflineStatus } from './components/OfflineStatus.tsx';
import { goToSearch, SearchPanel, matchId } from './components/SearchPanel.tsx';
import { SelectField } from './components/SelectField.tsx';
import { SettingsPanel } from './components/SettingsPanel.tsx';
import { WordNavigation } from './components/WordNavigation.tsx';
import { WordEntry } from './components/WordEntry.tsx';
import type { Dictionary, Entry } from './core/dictionary.ts';
import type { PackIndex } from './core/pack.ts';
import { searchAll, type Match } from './core/search.ts';
import { edition, loadDictionary, loadForms, loadIndex, PackError } from './data-source/loader.ts';
import { prepareOffline, type OfflineState } from './data-source/offline.ts';
import { keepUpdated } from './data-source/updates.ts';
import { dirOf, isTrial, languageName, TextContext, translator, UI_LANGS } from './i18n/index.ts';
import { builtInExam, ExamContext } from './exam.ts';
import { useTrail, type Place } from './history.ts';
import { usePreferences, type Preferences } from './preferences.ts';

/** What the bilingual exam edition would show. */
const withoutDefinitions = (e: Entry): Entry => ({ ...e, ipa: '', meanings: e.meanings.map((m) => ({ ...m, gloss: '', labels: [] })) });

export function App() {
  const [prefs, setPrefs, theme] = usePreferences();
  const { ui } = prefs;
  const exam = builtInExam ?? (prefs.mode === 'normal' ? undefined : prefs.mode);
  const practice = exam && !builtInExam;
  const [index, setIndex] = useState<PackIndex>();
  // The exam rules exclude languages that nobody has reviewed.
  const allowed = (lang: string) => !exam || !index?.packs.find((p) => p.lang === lang)?.unreviewed;
  const [first, second] =
    exam === 'french' ? ['fr', 'fr'] : allowed(prefs.first) && allowed(prefs.second) ? [prefs.first, prefs.second] : ['fr', 'en'];
  const t = useMemo(() => translator(ui), [ui]);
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
    () => {
      if (!dictionary) return [];
      const indexes = [...new Set([first, second])].map((l) => dictionary.index(l));
      if (exam !== 'french') return searchAll(indexes, deferred);
      return searchAll(indexes, deferred, 40).filter((m) => !dictionary.isProperNoun(m.word)).slice(0, 12);
    },
    // `forms`: search again once inflected forms are known.
    [dictionary, first, second, deferred, forms, exam],
  );

  // The open word, and its entries once they are read.
  const [open, setOpen] = useState<{ word: string; lang: string }>();
  useEffect(() => {
    idle.current = !query && !open;
  }, [query, open]);
  const [shown, setShown] = useState<{ word: string; lang: string; entries: Entry[] }>();
  const keepFocus = useRef(false);
  const show = (place: Place) => {
    keepFocus.current = false;
    setQuery(place.query);
    // Only real changes: an exam mode may be hiding the student's own choice of languages.
    if (place.first !== first || place.second !== second) setPrefs({ first: place.first, second: place.second });
    setOpen(place.word && place.lang ? { word: place.word, lang: place.lang } : undefined);
    if (!place.word) goToSearch();
  };
  const trail = useTrail({ first, second, query: '' }, show);
  useEffect(() => {
    if (!open) setShown(undefined);
    if (!open || !dictionary) return;
    let current = true;
    dictionary.lookup(open.word, open.lang, open.lang === first ? second : first).then(
      (entries) => {
        if (!current) return;
        setShown({ ...open, entries: exam === 'bilingual' ? entries.map(withoutDefinitions) : entries });
      },
      (e: unknown) => current && setError(e instanceof PackError ? e.reason : 'missing'),
    );
    return () => { current = false; };
  }, [open, dictionary, first, second, exam]);

  // Moves keyboard and screen-reader users to the entry, once it is on the page.
  useEffect(() => {
    if (shown && !keepFocus.current) heading.current?.focus();
  }, [shown]);

  // On narrow screens the list folds once a word is open, to leave the room to the word.
  const [listOpen, setListOpen] = useState(true);
  const choose = (word: string, lang: string, linked = false) => {
    setListOpen(false);
    keepFocus.current = false;
    trail.visit({ first, second, query, word, lang, linked });
    setOpen({ word, lang });
  };
  const browse = ({ word, lang }: Match) => {
    // Focus stays on the button, to go on browsing; the new position is announced.
    keepFocus.current = true;
    trail.replace({ first, second, query, word, lang });
    setOpen({ word, lang });
  };
  const { current, previous } = trail;
  const cameFrom = open && current?.linked && previous?.word && previous.lang ? { word: previous.word, lang: previous.lang } : undefined;
  const position = open ? matches.findIndex((m) => m.word === open.word && m.lang === open.lang) : -1;
  const setPair = (a: string, b: string) => {
    trail.visit({ first: a, second: b, query });
    setPrefs({ first: a, second: b, picked: true });
    setOpen(undefined);
  };
  /** The dictionaries follow the interface language, until the user chooses them. */
  const setUi = (lang: string) => {
    if (prefs.picked || lang === 'fr' || (first === 'fr' && second === lang)) return setPrefs({ ui: lang });
    trail.visit({ first: 'fr', second: lang, query });
    setPrefs({ ui: lang, first: 'fr', second: lang });
    setOpen(undefined);
  };
  const setMode = (mode: Preferences['mode']) => {
    setPrefs({ mode });
    clear();
  };
  const clear = () => {
    const empty = { first, second, query: '' };
    trail.reset(empty);
    show(empty);
  };
  const langs = (index?.packs.map((p) => p.lang) ?? [...new Set([first, second])]).filter(allowed).map((l): [string, string] => [l, languageName(t, l)]);

  return (
    <I18nProvider locale={UI_LANGS[ui]!.locale}>
      <ExamContext.Provider value={exam}>
      <TextContext.Provider value={t}>
        <a href="#search" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-surface focus:p-3">
          {t('skip')}
        </a>
        {/* Sizes below count in rem of the page (container queries), so that large text gets the narrow layout too. */}
        <div className="@container mx-auto max-w-6xl px-3 pb-8 sm:px-4">
          <header>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line py-3">
            <h1 className="flex items-center gap-3 min-w-0 text-[clamp(1rem,6vw,1.875rem)] font-bold text-accent">
              <Logo className="h-[1.4em] w-auto" />
              {t('app.title')}
            </h1>
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <SettingsPanel prefs={prefs} theme={theme} onChange={setPrefs} onUi={setUi} onMode={setMode} />
            </div>
            </div>
          </header>
          {exam && (
            <section aria-label={t(practice ? `practice.${exam}` : `exam.${exam}`)} className="mt-4 rounded-xl border-2 border-accent bg-surface p-3">
              <strong>{t(practice ? `practice.${exam}` : `exam.${exam}`)}</strong> {t(practice ? 'practice.help' : `exam.${exam}.help`)} {!practice && index && t('exam.version', { version: `${__VERSION__}-${index.build}` })}
              {practice && (
                <button type="button" className="min-h-11 cursor-pointer font-semibold text-accent underline" onClick={() => setMode('normal')}>
                  {t('practice.stop')}
                </button>
              )}
            </section>
          )}
          <main className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-4 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @3xl:gap-6">
            <div>
              {exam !== 'french' && <fieldset className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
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
                  <SearchPanel query={query} onQuery={(q) => {
                      setQuery(q);
                      setListOpen(true);
                    }} collapsed={open !== undefined && !listOpen} onExpand={() => setListOpen(true)} matches={matches} selected={open && matchId(open)} onChoose={(m) => choose(m.word, m.lang)} />
                </>
              )}
            </div>
            <div>
            <WordNavigation cameFrom={cameFrom} results={matches} position={position} onBrowse={browse} onClear={clear} />
            {shown && dictionary ? (
              <WordEntry {...{ ...shown, from: shown.lang, to: shown.lang === first ? second : first, simple: prefs.simple, onChoose: (word: string, lang: string) => choose(word, lang, true), headingRef: heading }} />
            ) : (
              <p className="hidden rounded-2xl border border-dashed border-line p-10 text-center text-muted @3xl:block">{t(exam === 'french' ? 'entry.empty.french' : 'entry.empty')}</p>
            )}
            </div>
          </main>
          <footer className="mt-10 flex flex-col items-center gap-2 text-center text-sm text-muted">
            <OfflineStatus state={offline} />
            {index && (
              <>
                <p className="font-semibold">
                  {t('app.title')} · {t('exam.version', { version: `${__VERSION__}-${index.build}` })}
                  {isTrial(ui) && ` · ${t('ui.unreviewed')}`}
                </p>
                <p>{t('about', { source: 'Wiktionnaire, Wiktionary / Kaikki.org', date: index.sourceDate, licence: 'CC BY-SA 4.0' })}</p>
              </>
            )}
          </footer>
        </div>
      </TextContext.Provider>
      </ExamContext.Provider>
    </I18nProvider>
  );
}
