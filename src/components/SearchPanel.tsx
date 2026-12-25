import { Autocomplete, Button, Input, Label, ListBox, ListBoxItem, SearchField, Text } from 'react-aria-components';
import type { Match } from '../core/search.ts';
import { useExam } from '../exam.ts';
import { dirOf, optional, useText } from '../i18n/index.ts';
import { Word } from './Word.tsx';

interface Props {
  query: string;
  onQuery: (query: string) => void;
  matches: Match[];
  onChoose: (match: Match) => void;
  selected?: string;
  /** On narrow screens, hides the list behind a button. */
  collapsed: boolean;
  onExpand: () => void;
  /** The dictionary is not ready: there are no results yet, which does not mean that the word is missing. */
  loading: boolean;
}

/**
 * React Aria moves focus to the search box when a result is pressed. By default the browser then scrolls to
 * the box, the result slides away from under the pointer and the press is lost: so never scroll on focus.
 */
function focusInPlace(input: HTMLInputElement | null) {
  if (input) input.focus = () => HTMLElement.prototype.focus.call(input, { preventScroll: true });
}

/** Takes the user to the search box. */
export function goToSearch() {
  const input = document.getElementById('search');
  input?.focus();
  input?.scrollIntoView({ block: 'nearest' });
}

export const matchId = (m: { lang: string; word: string }) => `${m.lang}:${m.word}`;

export function SearchPanel({ loading, query, onQuery, matches, onChoose, selected, collapsed, onExpand }: Props) {
  const t = useText();
  const exam = useExam();
  const first = matches[0];
  const status = !query.trim()
    ? ''
    : loading
      ? t('loading')
      : !first
        ? t('results.none')
        : first.kind === 'close'
          ? t('results.close', { n: matches.length, word: first.word })
          : t('results.count', { n: matches.length });
  return (
    <Autocomplete inputValue={query} onInputChange={onQuery}>
      <SearchField className="flex flex-col gap-1">
        <Label className="text-xl font-bold">{t('search.label')}</Label>
        <Text slot="description" className="text-muted">
          {t(exam === 'french' ? 'search.hint.french' : 'search.hint')}
        </Text>
        <div className="flex gap-2">
          <Input ref={focusInPlace} id="search" dir="auto" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="control h-14 w-full min-w-0 border-2 text-2xl [&::-webkit-search-cancel-button]:hidden" />
          {query && <Button aria-label={t('search.clear')} className="action h-14">{t('search.clear')}</Button>}
        </div>
      </SearchField>
      <div className="my-2 flex flex-wrap items-center justify-between gap-x-3">
        <p role="status" className="min-h-6 text-muted">
          {status}
        </p>
        {collapsed && matches.length > 0 && (
          <button
            type="button"
            className="min-h-11 cursor-pointer font-semibold text-accent underline @3xl:hidden"
            onClick={() => {
              onExpand();
              goToSearch();
            }}
          >
            {t('results.show')}
          </button>
        )}
      </div>
      <ListBox
        aria-label={t('results.label')}
        items={matches.map((m) => ({ ...m, id: matchId(m) }))}
        dependencies={[t, selected]}
        className={matches.length ? `-mx-3 overflow-hidden border-y border-line bg-surface @3xl:mx-0 @3xl:block @3xl:rounded-xl @3xl:border-x ${collapsed ? 'hidden' : ''}` : 'hidden'}
      >
        {(m) => (
          <ListBoxItem
            textValue={m.word}
            onAction={() => onChoose(m)}
            className={({ isFocused, isHovered }) =>
              `flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 border-s-8 px-3 py-1 outline-none ${
                isFocused || isHovered ? 'border-accent bg-accent text-on-accent' : m.id === selected ? 'border-accent bg-canvas' : 'border-transparent'
              }`
            }
          >
            <span className="min-w-0 text-lg font-semibold" dir={dirOf(m.lang)}>
              <Word lang={m.lang} className="wrap-anywhere">
                {m.word}
              </Word>
            </span>
            <span className="text-sm">
              {m.kind === 'close' && `${t('match.close')} · `}
              {m.kind === 'form' && query.trim() && (
                <>
                  <Word lang={m.lang}>{query.trim()}</Word> · {' '}
                </>
              )}
              {optional(t, `lang.${m.lang}`)}
            </span>
          </ListBoxItem>
        )}
      </ListBox>
    </Autocomplete>
  );
}
