import type { Entry, Meaning } from '../core/dictionary.ts';
import { PIVOT } from '../core/pack.ts';
import { useExam } from '../exam.ts';
import { optional, useText } from '../i18n/index.ts';
import { Speak } from './Speak.tsx';
import { Word } from './Word.tsx';

interface Props {
  word: string;
  from: string;
  to: string;
  entries: Entry[];
  simple: boolean;
  onChoose: (word: string, lang: string) => void;
  headingRef: React.Ref<HTMLHeadingElement>;
}

export function WordEntry({ word, from, to, entries, simple, onChoose, headingRef }: Props) {
  const t = useText();
  const exam = useExam();
  const translated = entries.some((e) => e.meanings.some((m) => m.translations.length));
  return (
    <article className="-mx-3 border-y border-line bg-surface p-4 @3xl:mx-0 @3xl:rounded-2xl @3xl:border-x @3xl:p-7">
      <header className="flex flex-wrap items-center gap-3">
        <h2 ref={headingRef} tabIndex={-1} className="min-w-0 wrap-anywhere text-[clamp(1.75rem,9vw,2.25rem)] leading-tight font-bold">
          <Word lang={from}>{word}</Word>
        </h2>
        <Speak word={word} lang={from} />
      </header>
      {!translated && exam !== 'french' && <p className="mt-4">{t('entry.none')}</p>}
      {entries.map((entry, i) => (
        <EntryPart key={i} {...{ entry, from, to, simple, onChoose }} />
      ))}
      {exam !== 'french' && entries.some((e) => e.meanings.some((m) => m.gloss)) && <p className="mt-6 text-sm text-muted">{t('entry.glosses')}</p>}
    </article>
  );
}

function EntryPart({ entry, from, to, simple, onChoose }: { entry: Entry; from: string; to: string; simple: boolean; onChoose: Props['onChoose'] }) {
  const t = useText();
  const exam = useExam();
  const limit = simple ? 2 : 6;
  const main = entry.meanings.filter((m) => exam === 'french' || m.translations.length);
  const others = exam ? [] : entry.meanings.filter((m) => !m.translations.length);
  const facts = [optional(t, `pos.${entry.pos}`), optional(t, `gender.${entry.gender}`)].filter(Boolean).join(', ');
  const list = (items: Meaning[]) => (
    <ol className="flex flex-col gap-5">
      {items.map((m, i) => (
        <MeaningItem key={i} {...{ m, from, to, onChoose }} />
      ))}
    </ol>
  );
  if (simple && !main.length) return null;
  return (
    <section className="mt-5 border-t border-line pt-4">
      {(facts || entry.ipa) && (
        <p className="mb-4 text-muted">
          {facts && <span className="font-semibold">{facts}</span>}
          {entry.ipa && !simple && (
            <span dir="ltr" className="ms-3 inline-block">
              [{entry.ipa}]
            </span>
          )}
        </p>
      )}
      {list(main.slice(0, limit))}
      {main.length > limit && (
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-accent">{t('entry.more')}</summary>
          {list(main.slice(limit))}
        </details>
      )}
      {!simple && others.length > 0 && (
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-accent">{t('entry.others')}</summary>
          {list(others)}
        </details>
      )}
    </section>
  );
}

function MeaningItem({ m, from, to, onChoose }: { m: Meaning; from: string; to: string; onChoose: Props['onChoose'] }) {
  const t = useText();
  const exam = useExam();
  return (
    <li>
      {m.translations.length > 0 && (
        <ul className="mb-2 flex flex-wrap items-center gap-2">
          {m.translations.map((w) => (
            <li key={w} className="flex max-w-full flex-wrap items-center gap-1">
              <button type="button" onClick={() => onChoose(w, to)} className="min-h-11 max-w-full min-w-0 cursor-pointer rounded-md bg-mark wrap-anywhere px-3 text-[clamp(1.25rem,6.5vw,1.5rem)] font-bold text-on-mark hover:underline">
                <Word lang={to} className="wrap-anywhere">
                  {w}
                </Word>
              </button>
              <Speak word={w} lang={to} />
            </li>
          ))}
        </ul>
      )}
      <p className="max-w-prose" hidden={exam === 'bilingual' && !m.labels.length}>
        {m.labels.map((l) => (
          <span key={l} className="me-2 rounded border border-line px-1.5 text-sm">
            {optional(t, `label.${l}`)}
          </span>
        ))}
        {m.gloss ? <Word lang={PIVOT}>{m.gloss}</Word> : !exam && <span className="text-muted">{t('entry.unknown')}</span>}
      </p>
      {m.via.length > 0 && from !== PIVOT && (
        <p className="text-sm text-muted">
          {t('entry.via')} <Word lang={PIVOT}>{m.via.join(', ')}</Word>
        </p>
      )}
    </li>
  );
}
