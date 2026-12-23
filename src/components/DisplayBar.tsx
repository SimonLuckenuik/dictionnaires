import { useText } from '../i18n/index.ts';
import type { Preferences } from '../preferences.ts';

const SIZES = [100, 125, 150, 175, 200];
const THEMES: [Preferences['theme'], string][] = [
  ['system', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 2v14a7 7 0 0 1 0-14Z'],
  ['light', 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4z'],
  ['dark', 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z'],
  ['contrast', 'M3 3h18v18H3zM5 5v14h14z'],
];

/** The settings most people need, always visible. */
export function DisplayBar({ prefs, onChange }: { prefs: Preferences; onChange: (change: Partial<Preferences>) => void }) {
  const t = useText();
  const at = Math.max(0, SIZES.indexOf(prefs.size));
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line pb-4">
      <div role="group" aria-label={t('settings.size')} className="flex items-center gap-2">
        <button type="button" className="action text-base" disabled={at === 0} onClick={() => onChange({ size: SIZES[at - 1]! })}>
          <span aria-hidden="true">A−</span>
          <span className="sr-only">{t('size.smaller')}</span>
        </button>
        <span role="status" className="min-w-14 text-center font-semibold">
          {prefs.size} %
        </span>
        <button type="button" className="action text-xl" disabled={at === SIZES.length - 1} onClick={() => onChange({ size: SIZES[at + 1]! })}>
          <span aria-hidden="true">A+</span>
          <span className="sr-only">{t('size.larger')}</span>
        </button>
      </div>
      <div role="group" aria-label={t('settings.theme')} className="flex flex-wrap gap-2">
        {THEMES.map(([theme, icon]) => (
          <button
            key={theme}
            type="button"
            aria-pressed={prefs.theme === theme}
            onClick={() => onChange({ theme })}
            className={`action gap-2 ${prefs.theme === theme ? 'bg-accent! text-on-accent!' : ''}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-current">
              <path fillRule="evenodd" d={icon} />
            </svg>
            {t(`theme.${theme}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
