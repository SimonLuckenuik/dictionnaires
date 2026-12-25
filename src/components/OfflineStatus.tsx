import type { OfflineState } from '../data-source/offline.ts';
import { useText } from '../i18n/index.ts';

/** Shows that the dictionary is loading, then the background download. Only the start and the end are announced, not every step. */
export function OfflineStatus({ loading, state }: { loading: boolean; state: OfflineState | undefined }) {
  const t = useText();
  const label = loading ? t('loading') : state && t(`offline.${state.status}`);
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <p role="status">{label}</p>
      {loading && <progress aria-label={label} className="h-3 w-40 accent-accent" />}
      {!loading && state?.status === 'working' && (
        <>
          <progress aria-label={label} max={state.total} value={state.done} className="h-3 w-40 accent-accent" />
          <span aria-hidden="true">{Math.round((100 * state.done) / state.total)} %</span>
        </>
      )}
    </div>
  );
}
