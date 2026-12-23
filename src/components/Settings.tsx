import { Button, Dialog, DialogTrigger, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { useText } from '../i18n/index.ts';
import type { Preferences } from '../preferences.ts';
import { SelectField } from './SelectField.tsx';

interface Props {
  prefs: Preferences;
  onChange: (change: Partial<Preferences>) => void;
}

export function Settings({ prefs, onChange }: Props) {
  const t = useText();
  return (
    <DialogTrigger>
      <Button className="action">{t('settings')}</Button>
      <ModalOverlay isDismissable className="fixed inset-0 z-10 flex items-center justify-center bg-black/60 p-3">
        <Modal className="max-h-full w-full max-w-md overflow-auto rounded-2xl border border-line bg-surface p-6 text-ink">
          <Dialog className="flex flex-col gap-5 outline-none">
            <Heading slot="title" className="text-2xl font-bold">
              {t('settings')}
            </Heading>
            <Check label={t('settings.simple')} help={t('settings.simple.help')} checked={prefs.simple} onChange={(simple) => onChange({ simple })} />
            <Check label={t('settings.spacing')} checked={prefs.spacing} onChange={(spacing) => onChange({ spacing })} />
            <SelectField
              label={t('settings.font')}
              value={prefs.font}
              onChange={(v) => onChange({ font: v as Preferences['font'] })}
              options={[['default', t('font.default')], ['wide', t('font.wide')], ['hand', t('font.hand')]]}
            />
            <Button slot="close" className="action">
              {t('settings.close')}
            </Button>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}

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
