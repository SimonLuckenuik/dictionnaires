import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Word } from '../components/Word.tsx';
import { normalize } from '../core/normalize.ts';
import { load } from './data.ts';
import { record } from './store.ts';
import type { Say } from './texts.ts';

const FIELD = 'paper mt-1 min-h-14 w-full rounded-2xl px-4 text-xl';

export function Propose({ lang, name, say }: { lang: string; name: string; say: Say }) {
  const [known, setKnown] = useState<Record<string, string[]>>({});
  const [fr, setFr] = useState('');
  const [tr, setTr] = useState('');
  const [note, setNote] = useState('');
  const [thanks, setThanks] = useState('');
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    first.current?.focus();
    // Only used to warn about words that exist: proposing works without it.
    load<Record<string, string[]>>(`${lang}-known`).then(setKnown, () => {});
  }, [lang]);
  const byKey = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const [word, list] of Object.entries(known)) map.set(normalize(word), [...(map.get(normalize(word)) ?? []), ...list]);
    return map;
  }, [known]);
  const existing = normalize(fr) ? byKey.get(normalize(fr)) : undefined;

  function send(e: FormEvent) {
    e.preventDefault();
    if (!fr.trim() || !tr.trim()) return;
    record({ kind: 'new', lang, fr: fr.trim(), tr: tr.trim(), note: note.trim() });
    setThanks(say('thanks', { word: fr.trim() }));
    setFr('');
    setTr('');
    setNote('');
    first.current?.focus();
  }

  return (
    <form onSubmit={send} className="m-auto flex w-full max-w-xl flex-col gap-5 py-6">
      <h1 className="text-4xl font-extrabold tracking-tight">{say('propose')}</h1>
      <p className="text-lg">{say('proposeIntro')}</p>
      <div>
        <label className="block font-semibold">
          {say('french')}
          <input ref={first} required lang="fr" dir="ltr" maxLength={80} autoComplete="off" value={fr} onChange={(e) => { setFr(e.target.value); setThanks(''); }} className={FIELD} />
        </label>
        <p role="status" className="mt-2 min-h-7 font-semibold text-accent">
          {thanks || (existing && <>{say('exists')} {existing.slice(0, 5).map((w, i) => <span key={w}>{i > 0 && ' · '}<Word lang={lang}>{w}</Word></span>)}</>)}
        </p>
      </div>
      <label className="block font-semibold">
        {say('translation', { lang: name })}
        <input required lang={lang} dir="auto" maxLength={120} autoComplete="off" value={tr} onChange={(e) => setTr(e.target.value)} className={FIELD} />
      </label>
      <label className="block font-semibold">
        {say('note')}
        <span className="block font-normal text-muted">{say('noteHelp')}</span>
        <input dir="auto" maxLength={300} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} className={FIELD} />
      </label>
      <div className="choices">
        <a href={`#${lang}`} className="pill border-2 border-line text-ink">{say('back')}</a>
        <button type="submit" className="pill bg-accent text-on-accent">{say('send')}</button>
      </div>
    </form>
  );
}
