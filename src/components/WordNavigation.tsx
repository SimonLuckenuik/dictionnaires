import type { Match } from '../core/search.ts';
import { useExam } from '../exam.ts';
import { useText } from '../i18n/index.ts';
import { Word } from './Word.tsx';

interface Props {
  /** The word whose translation was followed to get here. */
  cameFrom?: { word: string; lang: string };
  /** Search results, and the position of the open word among them or -1. */
  results: Match[];
  position: number;
  onBrowse: (match: Match) => void;
  onClear: () => void;
}

const Arrow = ({ d }: { d: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0 fill-none stroke-current rtl:-scale-x-100" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

/** Either the way back to the previous word, or the neighbours in the results. Each button names where it goes. */
export function WordNavigation({ cameFrom, results, position, onBrowse, onClear }: Props) {
  const t = useText();
  const exam = useExam();
  const browsing = !cameFrom && position >= 0 && results.length > 1;
  if (!cameFrom && !browsing && !exam) return null;
  const [before, after] = t('history.return', { word: '\n' }).split('\n');
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {cameFrom && (
        <button type="button" className="action max-w-full gap-2" onClick={() => history.back()}>
          <Arrow d="M9 6 4 11l5 5M4 11h10a5 5 0 0 1 0 10h-2" />
          <span className="min-w-0 wrap-anywhere">
            {before}
            <Word lang={cameFrom.lang}>{cameFrom.word}</Word>
            {after}
          </span>
        </button>
      )}
      {browsing && (
        <nav aria-label={t('results.browse')} className="flex max-w-full min-w-0 grow flex-wrap items-center justify-between gap-2">
          <Neighbour match={results[position - 1]} label={t('results.previous')} edge={t('results.first')} onBrowse={onBrowse} />
          <p role="status" className="order-first basis-full text-center text-muted @md:order-none @md:basis-auto">
            {t('results.position', { n: position + 1, total: results.length })}
          </p>
          <Neighbour match={results[position + 1]} label={t('results.next')} edge={t('results.last')} onBrowse={onBrowse} forward />
        </nav>
      )}
      {exam && (
        <button type="button" className="action" onClick={onClear}>
          {t('history.clear')}
        </button>
      )}
    </div>
  );
}

function Neighbour({ match, label, edge, onBrowse, forward }: { match?: Match; label: string; edge: string; onBrowse: (m: Match) => void; forward?: boolean }) {
  // Stays in place and focusable at both ends of the list, so that keyboard users are not thrown out.
  return (
    <button
      type="button"
      aria-disabled={!match}
      className="action max-w-[45%] gap-1 aria-disabled:cursor-default aria-disabled:border-line aria-disabled:text-muted"
      onClick={() => match && onBrowse(match)}
    >
      {!forward && <Arrow d="M15 5 8 12l7 7" />}
      {match ? (
        <span className="min-w-0 wrap-anywhere">
          <span className="sr-only">{label} </span>
          <Word lang={match.lang}>{match.word}</Word>
        </span>
      ) : (
        <span className="sr-only">{edge}</span>
      )}
      {forward && <Arrow d="m9 5 7 7-7 7" />}
    </button>
  );
}
