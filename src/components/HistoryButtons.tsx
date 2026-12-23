import { exam } from '../data-source/loader.ts';
import { useText } from '../i18n/index.ts';

interface Props {
  canGoBack: boolean;
  canGoForward: boolean;
  onClear: () => void;
}

const Arrow = ({ d }: { d: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-none stroke-current rtl:-scale-x-100" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

export function HistoryButtons({ canGoBack, canGoForward, onClear }: Props) {
  const t = useText();
  return (
    <nav aria-label={t('history')} className="mb-3 flex flex-wrap gap-2">
      <button type="button" className="action gap-1" disabled={!canGoBack} onClick={() => history.back()}>
        <Arrow d="M15 5 8 12l7 7" />
        {t('history.back')}
      </button>
      <button type="button" className="action gap-1" disabled={!canGoForward} onClick={() => history.forward()}>
        {t('history.forward')}
        <Arrow d="m9 5 7 7-7 7" />
      </button>
      {exam && (
        <button type="button" className="action" onClick={onClear}>
          {t('history.clear')}
        </button>
      )}
    </nav>
  );
}
