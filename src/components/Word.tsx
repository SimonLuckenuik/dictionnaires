import { dirOf } from '../i18n/index.ts';

/** Any text from the dictionary: carries its own language and direction (A11Y-4, UI-3). */
export function Word({ lang, children, className }: { lang: string; children: string; className?: string }) {
  return (
    <bdi lang={lang} dir={dirOf(lang)} className={className}>
      {children}
    </bdi>
  );
}
