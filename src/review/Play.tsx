import { create } from 'canvas-confetti';
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Word } from '../components/Word.tsx';
import { optional, type Translate } from '../i18n/index.ts';
import { load, totals } from './data.ts';
import { Failure } from './Game.tsx';
import { design, Mosaic, TileArt, TILES, type Tile } from './mosaic.tsx';
import { arrange, idOf, pick } from './order.ts';
import { doneIn, forget, record, save, saved, tilesIn } from './store.ts';
import type { GameKey, Say } from './texts.ts';
import type { Answer, ReviewWord, Verdict } from './types.ts';

interface Props { lang: string; name: string; say: Say; t: Translate; rtl: boolean }
type Deck = [now?: ReviewWord, next?: ReviewWord];
interface Flight { id: number; tile: Tile; from: DOMRect; to: DOMRect }

/** Answers closer together than this are slips: the next word has not been read yet. */
const PAUSE = 350;

export function Play({ lang, name, say, t, rtl }: Props) {
  const [words, setWords] = useState<ReviewWord[][]>();
  const [failed, setFailed] = useState(false);
  const [deck, setDeck] = useState<Deck>([]);
  const [tiles, setTiles] = useState(() => tilesIn(lang));
  const [exit, setExit] = useState<Verdict>('ok');
  const [fixing, setFixing] = useState(false);
  const [last, setLast] = useState<{ word: ReviewWord; answer: Answer & { kind: 'review' } }>();
  const [party, setParty] = useState(false);
  const [flight, setFlight] = useState<Flight>();
  const [news, setNews] = useState('');
  /** This session, and the last mosaic before it: the same French word is not shown again. */
  const [since] = useState(() => Math.max(0, Object.keys(doneIn(lang)).length - TILES));
  const lastTime = useRef(0);
  const stage = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const okButton = useRef<HTMLButtonElement>(null);
  const still = useReducedMotion();

  const start = useCallback(() => {
    setFailed(false);
    Promise.all([load<ReviewWord[]>(lang), totals(`bilan-${lang}`)]).then(
      ([list, csv]) => {
        const groups = arrange(list, csv);
        const now = pick(groups, doneIn(lang), since);
        setWords(groups);
        setDeck([now, pick(groups, doneIn(lang), since, [now])]);
      },
      () => setFailed(true),
    );
  }, [lang]);
  useEffect(start, [start]);

  const [now, next] = deck;
  /** After a mosaic is finished, it stays on the wall until the player goes on. */
  const level = Math.floor((party ? tiles - 1 : tiles) / TILES);
  const count = party ? TILES : tiles % TILES;

  function answer(verdict: Verdict, suggestion = '') {
    if (!now || !words || party || Date.now() - lastTime.current < PAUSE) return;
    lastTime.current = Date.now();
    const a: Answer & { kind: 'review' } = { kind: 'review', lang, fr: now.fr, pos: now.pos, tr: now.tr, verdict, suggestion: suggestion.trim() };
    record(a);
    setLast({ word: now, answer: a });
    setExit(verdict);
    setFixing(false);
    setDeck([next, pick(words, doneIn(lang), since, [next])]);
    if (verdict === 'skip') return setNews('');
    const slot = wall.current?.querySelector(`[data-slot="${count}"]`);
    if (!still && slot && stage.current)
      setFlight({ id: lastTime.current, tile: design(lang, level).tiles[count]!, from: stage.current.getBoundingClientRect(), to: slot.getBoundingClientRect() });
    const total = tiles + 1;
    setTiles(total);
    const laid = total % TILES;
    setNews(laid && laid % 6 === 0 ? say(`cheer${laid / 6}` as GameKey) : '');
    if (!laid) {
      setParty(true);
      setLast(undefined);
      navigator.vibrate?.([30, 40, 60]);
    }
  }

  function undo() {
    if (!last || !words) return;
    forget(last.answer);
    setTiles(tilesIn(lang));
    setExit('skip');
    setFixing(false);
    setDeck([last.word, now]);
    setLast(undefined);
    setNews(say('undone'));
    okButton.current?.focus();
  }

  // The answer buttons come back once the correction is closed.
  const wasFixing = useRef(false);
  useEffect(() => {
    if (wasFixing.current && !fixing) okButton.current?.focus();
    wasFixing.current = fixing;
  }, [fixing]);

  // Arrow keys answer, except while typing.
  const keys = useRef((_: KeyboardEvent) => {});
  keys.current = (e) => {
    if (fixing || party || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === forward) answer('ok');
    else if (e.key === backward) setFixing(true);
    else if (e.key === 'ArrowDown') answer('skip');
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const press = (e: KeyboardEvent) => keys.current(e);
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);

  if (failed) return <Failure say={say} retry={start} />;
  if (!words) return <p role="status" className="m-auto">{say('loading')}</p>;

  if (party) return <Party lang={lang} level={level} total={tiles} name={name} say={say} next={() => setParty(false)} />;

  return (
    <div className="my-auto grid grid-cols-[minmax(0,1fr)] items-center gap-x-12 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <section ref={wall} className="flex flex-wrap items-center gap-4 md:order-2 md:flex-col md:items-stretch">
        <Mosaic lang={lang} level={level} count={count} animate className="size-14 shrink-0 md:size-auto" label={say('tiles', { n: count, total: TILES })} />
        <div className="min-w-0 md:text-center">
          <p className="font-bold max-md:sr-only">{say('mosaicNumber', { n: level + 1 })}</p>
          <p className="text-muted" aria-hidden="true">{say('tiles', { n: count, total: TILES })}</p>
          <p role="status" className="min-h-7 font-bold text-accent">{news}</p>
        </div>
      </section>

      <section className="min-w-0 md:order-1">
        {now ? (
          <>
            <h1 className="mb-2 text-center text-lg font-bold text-balance sm:mb-3 sm:text-2xl">{say('question', { lang: name })}</h1>
            <div ref={stage} className="relative mx-auto grid max-w-xl">
              {next && <div aria-hidden="true" className="paper absolute inset-0 translate-y-5 scale-[0.92] rounded-[2rem] opacity-50" />}
              <AnimatePresence initial={false} custom={{ exit, rtl }}>
                <Card key={idOf(now)} word={now} lang={lang} say={say} t={t} rtl={rtl} exit={exit} still={fixing} onAnswer={(v) => (v === 'fix' ? setFixing(true) : answer(v))} />
              </AnimatePresence>
            </div>
            <p className="sr-only" aria-live="polite">
              <Word lang="fr">{now.fr}</Word> : <Word lang={lang}>{now.tr}</Word>
            </p>
            <div className="mx-auto mt-6 max-w-xl sm:mt-7">
              {fixing && <Correction lang={lang} say={say} send={(s) => answer('fix', s)} back={() => setFixing(false)} />}
              <div className={fixing ? 'sr-only' : ''} inert={fixing}>
                <div className="choices">
                  <button type="button" className="pill bg-[#ffd65c] text-[#14213d]" onClick={() => setFixing(true)}>
                    <Icon d="M4 20l1-5L16 4l4 4L9 19Z" />{say('fix')}
                  </button>
                  <button ref={okButton} type="button" className="pill bg-[#8ff0c1] text-[#0b2b36]" onClick={() => answer('ok')}>
                    <Icon d="M4 13l5 5L20 6" />{say('ok')}
                  </button>
                </div>
                <div className="mt-2 choices">
                  <button type="button" className="min-h-11 cursor-pointer rounded-xl font-semibold underline underline-offset-4 disabled:cursor-default disabled:text-muted disabled:no-underline" disabled={!last} onClick={undo}>{say('undo')}</button>
                  <button type="button" className="min-h-11 cursor-pointer rounded-xl font-semibold underline underline-offset-4" onClick={() => answer('skip')}>{say('skip')}</button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <h1 className="text-center text-3xl font-bold">{say('finished')}</h1>
        )}
        <p className="mt-3 text-center"><a href={`#${lang}/mot`} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">+ {say('propose')}</a></p>
        <p className="hidden text-center text-sm text-muted md:block">{say('keys')}</p>
      </section>

      {flight && (
        <motion.svg
          key={flight.id}
          aria-hidden="true"
          viewBox="-10 -10 20 20"
          className="pointer-events-none fixed top-0 left-0 z-20 size-12 drop-shadow-xl"
          initial={{ x: flight.from.x + flight.from.width / 2 - 24, y: flight.from.y + flight.from.height / 2 - 24, scale: 0.4, rotate: -180 }}
          animate={{ x: flight.to.x + flight.to.width / 2 - 24, y: flight.to.y + flight.to.height / 2 - 24, scale: [0.4, 1.7, flight.to.width / 48], rotate: 0 }}
          transition={{ duration: 0.46, ease: [0.5, 0, 0.3, 1] }}
          onAnimationComplete={() => setFlight(undefined)}
        >
          <TileArt tile={flight.tile} />
        </motion.svg>
      )}
    </div>
  );
}

const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0 fill-none stroke-current" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

type Leaving = { exit: Verdict; rtl: boolean };
const side = ({ exit, rtl }: Leaving) => (exit === 'skip' ? 0 : (exit === 'ok' ? 1 : -1) * (rtl ? -1 : 1));
const CARD = {
  hidden: { scale: 0.94, y: 12, opacity: 0.5 },
  shown: { scale: 1, y: 0, x: 0, rotate: 0, opacity: 1, transition: { type: 'spring', stiffness: 420, damping: 26 } as const },
  gone: (l: Leaving) => ({ x: side(l) * 520, y: l.exit === 'skip' ? 160 : -30, rotate: side(l) * 16, opacity: 0, zIndex: 20, transition: { duration: 0.32, ease: 'easeIn' as const } }),
};

interface CardProps { word: ReviewWord; lang: string; say: Say; t: Translate; rtl: boolean; exit: Verdict; still: boolean; onAnswer: (v: Verdict) => void }
function Card({ word, lang, say, t, rtl, exit, still, onAnswer }: CardProps) {
  const x = useMotionValue(0);
  const forward = rtl ? -1 : 1;
  const ok = useTransform(x, [0, 56 * forward], [0, 1]);
  const fix = useTransform(x, [0, -56 * forward], [0, 1]);
  const reduced = useReducedMotion();
  const [learning, setLearning] = useState(!saved.swiped);
  const demo = useRef<{ stop: () => void }>(undefined);
  // The first card moves by itself to both sides, which also shows what each side means.
  useEffect(() => {
    if (!learning || demonstrated || reduced) return;
    demo.current = animate(x, [0, 56 * forward, 56 * forward, 0, -56 * forward, -56 * forward, 0], { delay: 1.2, duration: 3.2, ease: 'easeInOut' });
    demonstrated = true;
    return () => demo.current?.stop();
  }, []);
  useEffect(() => {
    if (!still) return;
    demo.current?.stop();
    x.set(0);
  }, [still]);
  const size = word.tr.length > 24 ? 'text-[min(1.6rem,8vw)] sm:text-4xl' : word.tr.length > 8 ? 'text-[min(2.1rem,10vw)] sm:text-6xl' : 'text-[min(3rem,13vw)] sm:text-6xl';
  return (
    <motion.article
      data-card
      className="paper relative z-10 col-start-1 row-start-1 flex min-h-64 cursor-grab touch-pan-y flex-col items-center justify-center gap-2 rounded-[2rem] px-7 pt-5 pb-7 text-center sm:gap-3 sm:pt-7 select-none active:cursor-grabbing sm:min-h-80"
      style={{ x }}
      variants={CARD}
      custom={{ exit, rtl }}
      initial="hidden"
      animate="shown"
      exit="gone"
      drag={still ? false : 'x'}
      dragSnapToOrigin
      dragElastic={0.8}
      onPointerDown={() => demo.current?.stop()}
      onDragEnd={(_, { offset, velocity }) => {
        const pull = (offset.x + velocity.x * 0.15) * forward;
        if (Math.abs(pull) <= 130) return;
        saved.swiped = true;
        save();
        setLearning(false);
        onAnswer(pull > 0 ? 'ok' : 'fix');
      }}
    >
      <p className="text-2xl font-semibold wrap-anywhere sm:text-3xl"><Word lang="fr">{word.fr}</Word></p>
      <p className="text-muted max-sm:text-[0.9375rem] max-sm:leading-snug">
        {optional(t, `pos.${word.pos}`)}
        {word.gloss ? <> · <Word lang="fr">{word.gloss}</Word></> : <> · {say('nogloss')}</>}
      </p>
      <span aria-hidden="true" className="my-1 h-1 w-12 rounded-full bg-[#ffd65c]" />
      <p className={`leading-snug font-bold wrap-anywhere ${size}`}><Word lang={lang}>{word.tr}</Word></p>
      <Chevron className="start-1 text-[#a03a1f] rtl:-scale-x-100" d="M15 4l-8 8 8 8" />
      <Chevron className="end-1 text-[#1a6b45] rtl:-scale-x-100" d="M9 4l8 8-8 8" />
      {learning && (
        <svg data-swipe aria-hidden="true" viewBox="0 0 48 32" className="absolute bottom-0.5 h-6 w-9 fill-none stroke-[#46536e]" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 4L4 8l5 4M4 8h10M39 4l5 4-5 4M44 8H34" />
          <path d="M21 19V8a2.6 2.6 0 0 1 5.200 0v8l6 1.400a3.500 3.500 0 0 1 2.600 4l-1.200 5.600a3 3 0 0 1-3 2.400h-6.400a3 3 0 0 1-2.300-1.100L16 21.600a2.200 2.200 0 0 1 3.200-3Z" fill="#fff" />
        </svg>
      )}
      <Stamp opacity={ok} className="end-4 rotate-12 text-[#1a6b45]">{say('ok')}</Stamp>
      <Stamp opacity={fix} className="start-4 -rotate-12 text-[#a03a1f]">{say('fix')}</Stamp>
    </motion.article>
  );
}

/** The demonstration plays once per visit, on the first card. */
let demonstrated = false;

/** Hints that the card can be pushed to this side. */
const Chevron = ({ d, className }: { d: string; className: string }) => (
  <svg data-chevron aria-hidden="true" viewBox="0 0 24 24" className={`absolute top-1/2 size-6 -translate-y-1/2 fill-none stroke-current ${className}`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

function Stamp({ opacity, className, children }: { opacity: ReturnType<typeof useMotionValue<number>>; className: string; children: string }) {
  return <motion.span data-stamp aria-hidden="true" style={{ opacity }} className={`absolute top-4 rounded-xl border-4 border-current bg-white px-3 py-1 text-lg font-extrabold ${className}`}>{children}</motion.span>;
}

function Correction({ lang, say, send, back }: { lang: string; say: Say; send: (text: string) => void; back: () => void }) {
  const [text, setText] = useState('');
  return (
    <motion.form
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={(e) => { e.preventDefault(); send(text); }}
      onKeyDown={(e) => e.key === 'Escape' && back()}
    >
      <label className="block font-semibold">
        {say('better')}
        <input autoFocus lang={lang} dir="auto" maxLength={120} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} className="paper mt-1 min-h-14 w-full rounded-2xl px-4 text-xl" />
      </label>
      <div className="mt-3 choices">
        <button type="button" className="pill border-2 border-line" onClick={back}>{say('back')}</button>
        <button type="submit" className="pill bg-[#ffd65c] text-[#14213d]">{say('send')}</button>
      </div>
    </motion.form>
  );
}

function Party({ lang, level, total, name, say, next }: { lang: string; level: number; total: number; name: string; say: Say; next: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    title.current?.focus();
    const { colours } = design(lang, level);
    const confetti = create(sky.current!, { resize: true, disableForReducedMotion: true });
    const shoot = (x: number, angle: number) => void confetti({ particleCount: 70, spread: 65, startVelocity: 48, angle, origin: { x, y: 0.75 }, colors: colours, shapes: ['square'] });
    const timers = [650, 950].map((delay, i) => setTimeout(() => shoot(i, i ? 120 : 60), delay));
    return () => {
      timers.forEach(clearTimeout);
      confetti.reset();
    };
  }, []);
  return (
    <section className="m-auto flex max-w-xl flex-col items-center gap-5 py-6 text-center">
      <canvas ref={sky} aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 size-full" />
      <motion.div initial={{ rotate: -8, scale: 0.8 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 9, delay: 0.5 }}>
        <Mosaic lang={lang} level={level} count={TILES} party className="size-64 max-w-full sm:size-80" label={say('mosaicNumber', { n: level + 1 })} />
      </motion.div>
      <h1 ref={title} tabIndex={-1} className="text-4xl font-extrabold tracking-tight outline-none sm:text-5xl">{say('complete')}</h1>
      <p className="text-lg text-pretty">{say('completeText', { n: total, lang: name })}</p>
      <button type="button" className="pill bg-accent px-8 text-on-accent" onClick={next}>{say('next')}</button>
      <a href="#" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{say('home')}</a>
    </section>
  );
}
