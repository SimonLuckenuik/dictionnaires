import type { OfflineState } from '../data-source/offline.ts';
import { useText } from '../i18n/index.ts';

/** Shows the background download. Only the start and the end are announced, not every step. */
export function OfflineStatus({ state }: { state: OfflineState | undefined }) {
  const t = useText();
  const label = state && t(`offline.${state.status}`);
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
      <p role="status">{label}</p>
      {state?.status === 'working' && (
        <>
          <progress aria-label={label} max={state.total} value={state.done} className="h-3 w-40 accent-accent" />
          <span aria-hidden="true">{Math.round((100 * state.done) / state.total)} %</span>
        </>
      )}
    </div>
  );
}
