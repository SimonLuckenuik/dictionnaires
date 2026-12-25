import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Logo } from '../components/Logo.tsx';
import { SelectField } from '../components/SelectField.tsx';
import { Word } from '../components/Word.tsx';
import { deviceLanguages } from '../i18n/device.ts';
import { dirOf, isTrial, languageName, optional, ownName, translator, UI_LANGS } from '../i18n/index.ts';
import { load, totals } from './data.ts';
import { Mosaic, TILES } from './mosaic.tsx';
import { readProgress, type Progress } from './order.ts';
import { Play } from './Play.tsx';
import { Propose } from './Propose.tsx';
import { API, save, saved, tilesIn } from './store.ts';
import { sayIn, type Say } from './texts.ts';
import type { ReviewLang } from './types.ts';

/** What the person chose in the dictionary, on the same website. */
function dictionaryChoices(): { ui?: string; first?: string; second?: string } {
  try {
    return JSON.parse(localStorage.getItem('dictionary-preferences') ?? '{}');
  } catch {
    return {};
  }
}

function firstUi(): string {
  return [saved.ui ?? dictionaryChoices().ui, ...deviceLanguages()].find((l) => l && l in UI_LANGS) ?? 'fr';
}

/** The languages this person probably speaks, the most certain first. */
function likely(ui: string, langs: ReviewLang[]): ReviewLang[] {
  const { first, second } = dictionaryChoices();
  const played = langs.map((l) => l.lang).filter(tilesIn).sort((a, b) => tilesIn(b) - tilesIn(a));
  const device = deviceLanguages();
  // Many devices offer Persian but not Dari.
  if (device.includes('fa')) device.push('prs');
  const all = new Set([ui, ...played, second, first, ...device]);
  return [...all].flatMap((l) => langs.find((x) => x.lang === l) ?? []).slice(0, 2);
}

type Screen = { name: 'home' } | { name: 'play' | 'propose'; lang: string };
/** The screen is in the address (#prs, #prs/mot), so Back works and a language can be shared as a link. */
function readScreen(): Screen {
  const [lang, page] = location.hash.slice(1).split('/');
  return lang ? { name: page ? 'propose' : 'play', lang } : { name: 'home' };
}

export function Game() {
  const [ui, setUi] = useState(firstUi);
  const [screen, setScreen] = useState(readScreen);
  const [langs, setLangs] = useState<ReviewLang[]>();
  const [failed, setFailed] = useState(false);
  const say = sayIn(ui);
  const t = translator(ui);
  const nameOf = (lang: string) => optional(t, `lang.${lang}`) || lang;

  const start = useCallback(() => {
    setFailed(false);
    load<ReviewLang[]>('index').then(setLangs, () => setFailed(true));
  }, []);
  useEffect(start, [start]);
  useEffect(() => {
    const change = () => {
      setScreen(readScreen());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    document.documentElement.lang = ui;
    document.documentElement.dir = dirOf(ui);
    document.title = say('title');
  }, [ui]);

  const known = screen.name !== 'home' && langs?.some((l) => l.lang === screen.lang);
  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 pb-6">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
          <a href="#" className="flex min-h-11 items-center gap-2 font-bold text-ink">
            <Logo className="size-9 shrink-0" />
            {screen.name === 'home' ? <span className="sr-only">{say('home')}</span> : <span>{say('home')}</span>}
          </a>
          {screen.name === 'home' ? (
            <SelectField
              label={say('ui')}
              hideLabel
              value={ui}
              options={Object.keys(UI_LANGS).map((l) => [l, languageName(t, l)])}
              onChange={(v) => {
                saved.ui = v;
                save();
                setUi(v);
              }}
            />
          ) : (
            <span className="font-semibold">{nameOf(screen.lang)}</span>
          )}
        </header>
        <main className="flex flex-1 flex-col">
          {failed ? (
            <Failure say={say} retry={start} />
          ) : !langs ? (
            <p role="status" className="m-auto">{say('loading')}</p>
          ) : screen.name === 'home' || !known ? (
            <Home langs={langs} mine={likely(ui, langs)} say={say} nameOf={nameOf} number={(n) => n.toLocaleString(UI_LANGS[ui]!.locale)} />
          ) : screen.name === 'play' ? (
            <Play key={screen.lang} lang={screen.lang} name={nameOf(screen.lang)} say={say} t={t} rtl={dirOf(ui) === 'rtl'} />
          ) : (
            <Propose key={screen.lang} lang={screen.lang} name={nameOf(screen.lang)} say={say} />
          )}
        </main>
        <footer className="mt-6 text-center text-sm text-muted">
          {!API && <p>{say('trial')}</p>}
          <p>
            {t('exam.version', { version: __VERSION__ })}
            {isTrial(ui) && ` · ${t('ui.unreviewed')}`}
          </p>
        </footer>
      </div>
    </MotionConfig>
  );
}

export function Failure({ say, retry }: { say: Say; retry: () => void }) {
  return (
    <div role="alert" className="m-auto flex max-w-md flex-col items-center gap-4 text-center">
      <p>{say('failed')}</p>
      <button type="button" className="pill bg-accent text-on-accent" onClick={retry}>{say('retry')}</button>
    </div>
  );
}

function Home({ langs, mine, say, nameOf, number }: { langs: ReviewLang[]; mine: ReviewLang[]; say: Say; nameOf: (l: string) => string; number: (n: number) => string }) {
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  useEffect(() => void totals('statistiques').then((csv) => setProgress(readProgress(csv))), []);
  const finished = langs.map(({ lang }) => ({ lang, level: Math.floor(tilesIn(lang) / TILES) })).filter((l) => l.level > 0);
  const card = ({ lang, words }: ReviewLang, big: boolean) => {
    const tiles = tilesIn(lang);
    const level = Math.floor(tiles / TILES);
    return (
      <li key={lang}>
        <a href={`#${lang}`} className={`flex h-full flex-wrap items-center gap-4 rounded-3xl bg-surface text-ink transition-transform duration-200 hover:-translate-y-1 hover:rotate-[0.4deg] ${big ? 'border-4 border-accent p-3 sm:p-5' : 'p-4'}`}>
          <Mosaic lang={lang} level={level} count={tiles % TILES || (tiles ? 0 : 12)} className={`${big ? 'size-20 sm:size-28' : 'size-20'} shrink-0 ${tiles ? '' : 'opacity-70'}`} />
          <span className="min-w-0">
            <span className={`block font-bold ${big ? 'text-2xl sm:text-4xl' : 'text-2xl'}`}><Word lang={lang}>{ownName(lang)}</Word></span>
            <span className="block text-muted">{nameOf(lang)}</span>
            <span className="block text-sm text-muted">{tiles ? say('checked', { n: number(tiles) }) : say('words', { n: number(words) })}</span>
          </span>
          {!!progress[lang]?.seen && <Together progress={progress[lang]} words={words} text={say('together', { seen: number(progress[lang].seen), ok: number(progress[lang].approved) })} />}
        </a>
      </li>
    );
  };
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-6 py-6 sm:grid-cols-[1fr_auto] sm:py-10">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-balance hyphens-auto sm:text-6xl">{say('title')}</h1>
          <p className="mt-4 max-w-xl text-lg text-pretty sm:text-xl">{say('intro')}</p>
        </div>
        <Mosaic lang="accueil" level={2} count={TILES} party className="hidden size-64 rotate-6 sm:block lg:size-80" />
      </div>
      {mine.length > 0 && (
        <>
          <h2 className="mb-3 text-2xl font-bold text-accent">{say('foryou')}</h2>
          <ul className="mb-8 grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-3">{mine.map((l) => card(l, true))}</ul>
        </>
      )}
      <h2 className="mb-3 text-xl font-bold">{say(mine.length ? 'others' : 'choose')}</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-3">{langs.filter((l) => !mine.includes(l)).map((l) => card(l, false))}</ul>
      {finished.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 font-bold">{say('mine')}</h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {finished.map(({ lang, level }) => (
              <li key={lang} className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
                <Word lang={lang}>{ownName(lang)}</Word>
                {Array.from({ length: Math.min(level, 6) }, (_, i) => level - 1 - i).map((l) => (
                  <Mosaic key={l} lang={lang} level={l} count={TILES} className="size-8" label={say('mosaicNumber', { n: l + 1 })} />
                ))}
                {level > 6 && <bdi>+{number(level - 6)}</bdi>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-8 max-w-3xl text-sm text-muted">{say('privacy')}</p>
      <p className="mt-2"><a className="inline-flex min-h-11 items-center underline" href="../">{say('dictionary')}</a></p>
    </>
  );
}

/** What everyone did together: words seen in a light colour, approved ones in a bright colour on top. */
function Together({ progress, words, text }: { progress: Progress; words: number; text: string }) {
  const width = (n: number) => ({ width: `${Math.min(100, Math.max(n && 2, (n / words) * 100))}%` });
  return (
    <span className="block w-full">
      <span aria-hidden="true" className="relative mb-1 block h-2 overflow-hidden rounded-full bg-canvas">
        <span className="absolute inset-y-0 start-0 rounded-full bg-line" style={width(progress.seen)} />
        <span className="absolute inset-y-0 start-0 rounded-full bg-accent" style={width(progress.approved)} />
      </span>
      <span className="block text-sm text-muted">{text}</span>
    </span>
  );
}
