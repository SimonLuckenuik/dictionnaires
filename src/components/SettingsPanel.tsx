import type { ReactNode } from 'react';
import { Button, Dialog, DialogTrigger, Popover } from 'react-aria-components';
import { builtInExam } from '../exam.ts';
import { languageName, UI_LANGS, useText } from '../i18n/index.ts';
import type { Preferences, Theme } from '../preferences.ts';
import { SelectField } from './SelectField.tsx';

const SIZES = [100, 125, 150, 175, 200];
const GEAR = 'M10.3 2h3.4l.5 2.7 1.700.7L18.2 3.9l2.4 2.4-1.6 2.200.7 1.7 2.700.5v3.4l-2.700.5-.7 1.7 1.6 2.2-2.4 2.4-2.2-1.6-1.700.7-.5 2.7h-3.4l-.5-2.7-1.7-.7-2.2 1.6-2.4-2.4 1.6-2.2-.7-1.7-2.7-.5v-3.4l2.7-.5.7-1.7-1.6-2.2 2.4-2.4 2.2 1.6 1.7-.7ZM12 8.500a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z';
const THEMES: [Theme, string][] = [
  ['light', 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4z'],
  ['dark', 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z'],
  ['contrast', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 2v14a7 7 0 0 1 0-14Z'],
];

interface Props {
  prefs: Preferences;
  theme: Theme;
  onChange: (change: Partial<Preferences>) => void;
  onUi: (ui: string) => void;
  onMode: (mode: Preferences['mode']) => void;
}

/** All settings behind one quiet icon: looking up a word comes first. */
export function SettingsPanel({ prefs, theme, onChange, onUi, onMode }: Props) {
  const t = useText();
  const at = Math.max(0, SIZES.indexOf(prefs.size));
  return (
      <Menu label={t('settings')} icon={GEAR}>
        <SelectField
          label={t('ui.language')}
          value={prefs.ui}
          onChange={onUi}
          options={Object.keys(UI_LANGS).map((l) => [l, languageName(t, l)])}
        />
        <div role="group" aria-label={t('settings.size')} className="flex flex-col gap-1">
          <span className="font-semibold">{t('settings.size')}</span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="action text-base" disabled={at === 0} onClick={() => onChange({ size: SIZES[at - 1]! })}>
              <span aria-hidden="true">A−</span>
              <span className="sr-only">{t('size.smaller')}</span>
            </button>
            <span role="status">{prefs.size} %</span>
            <button type="button" className="action text-xl" disabled={at === SIZES.length - 1} onClick={() => onChange({ size: SIZES[at + 1]! })}>
              <span aria-hidden="true">A+</span>
              <span className="sr-only">{t('size.larger')}</span>
            </button>
          </div>
        </div>
        <div role="group" aria-label={t('settings.theme')} className="flex flex-col gap-1">
          <span className="font-semibold">{t('settings.theme')}</span>
          <div className="flex flex-wrap gap-2">
          {THEMES.map(([name, icon]) => (
            <button
              key={name}
              type="button"
              aria-pressed={theme === name}
              onClick={() => onChange({ theme: name })}
              className={`action grow gap-2 ${theme === name ? 'bg-accent! text-on-accent!' : ''}`}
            >
              <Icon d={icon} />
              {t(`theme.${name}`)}
            </button>
          ))}
          </div>
        </div>
        <SelectField
          label={t('settings.font')}
          value={prefs.font}
          onChange={(v) => onChange({ font: v as Preferences['font'] })}
          options={[['default', t('font.default')], ['wide', t('font.wide')], ['hand', t('font.hand')]]}
        />
        <Check label={t('settings.spacing')} checked={prefs.spacing} onChange={(spacing) => onChange({ spacing })} />
        <Check label={t('settings.simple')} help={t('settings.simple.help')} checked={prefs.simple} onChange={(simple) => onChange({ simple })} />
        {!builtInExam && (
          <div className="border-t border-line pt-4">
            <SelectField
              label={t('mode')}
              value={prefs.mode}
              onChange={(v) => onMode(v as Preferences['mode'])}
              options={[['normal', t('mode.normal')], ['bilingual', t('mode.bilingual')], ['french', t('mode.french')]]}
            />
          </div>
        )}
      </Menu>
  );
}

function Menu({ label, icon, children }: { label: string; icon: string; children: ReactNode }) {
  return (
    <DialogTrigger>
      <Button className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink aria-expanded:bg-surface aria-expanded:text-ink">
        <Icon d={icon} />
        <span className="sr-only">{label}</span>
      </Button>
      <Popover placement="bottom end" className="w-80 max-w-[calc(100vw-1.5rem)] overflow-auto rounded-2xl border border-line bg-surface p-4 text-ink shadow-xl">
        <Dialog aria-label={label} className="flex flex-col gap-4 outline-none">
          {children}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0 fill-current">
    <path fillRule="evenodd" d={d} />
  </svg>
);

function Check({ label, help, checked, onChange }: { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-6 shrink-0 accent-accent" />
      <span>
        <span className="font-semibold">{label}</span>
        {help && <span className="block text-sm text-muted">{help}</span>}
      </span>
    </label>
  );
}
