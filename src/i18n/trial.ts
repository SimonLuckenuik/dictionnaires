import type { Key } from './index.ts';
import prs from './prs.json';
import zh from './zh.json';
import pt from './pt.json';
import ru from './ru.json';
import fa from './fa.json';
import ro from './ro.json';
import uk from './uk.json';
import vi from './vi.json';

/**
 * Interface languages translated by AI, which no speaker has reviewed. The exam editions do not contain them.
 * Once reviewed, move a language to index.ts.
 */
export const TRIAL_TEXTS: Record<string, Record<Key, string>> = __EXAM__ ? {} : { prs, zh, pt, ru, fa, ro, uk, vi };
/** Persian with the same digits as the rest of the page. */
const PERSIAN = 'fa-IR-u-nu-latn';
export const TRIAL_LANGS: Record<string, { locale: string }> = __EXAM__
  ? {}
  : { prs: { locale: PERSIAN }, zh: { locale: 'zh-CN' }, pt: { locale: 'pt-PT' }, ru: { locale: 'ru-RU' }, fa: { locale: PERSIAN }, ro: { locale: 'ro-RO' }, uk: { locale: 'uk-UA' }, vi: { locale: 'vi-VN' } };
