import { Autocomplete, Button, Input, Label, ListBox, ListBoxItem, SearchField, Text } from 'react-aria-components';
import type { Match } from '../core/search.ts';
import { exam } from '../data-source/loader.ts';
import { dirOf, optional, useText } from '../i18n/index.ts';
import { Word } from './Word.tsx';

interface Props {
  query: string;
  onQuery: (query: string) => void;
  matches: Match[];
  onChoose: (match: Match) => void;
  selected?: string;
}

export const matchId = (m: { lang: string; word: string }) => `${m.lang}:${m.word}`;

export function SearchPanel({ query, onQuery, matches, onChoose, selected }: Props) {
  const t = useText();
  const first = matches[0];
  const status = !query.trim()
    ? ''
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
          <Input id="search" dir="auto" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="control h-14 w-full min-w-0 border-2 text-2xl [&::-webkit-search-cancel-button]:hidden" />
          {query && <Button className="action h-14">{t('search.clear')}</Button>}
        </div>
      </SearchField>
      <p role="status" className="my-2 min-h-6 text-muted">
        {status}
      </p>
      <ListBox
        aria-label={t('results.label')}
        items={matches.map((m) => ({ ...m, id: matchId(m) }))}
        dependencies={[t, selected]}
        className={matches.length ? 'overflow-hidden rounded-xl border border-line bg-surface' : 'hidden'}
      >
        {(m) => (
          <ListBoxItem
            textValue={m.word}
            onAction={() => onChoose(m)}
            className={({ isFocused, isHovered }) =>
              `flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 border-s-8 px-3 py-1 outline-none ${
                isFocused || isHovered ? 'border-accent bg-accent text-on-accent' : m.id === selected ? 'border-accent' : 'border-transparent'
              }`
            }
          >
            <span className="min-w-0 text-lg font-semibold" dir={dirOf(m.lang)}>
              <Word lang={m.lang} className="break-words">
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
