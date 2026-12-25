# Adding a language

Adding a dictionary language needs configuration, a data build and a human review. App code does not change.
Dari (`prs`) is used as the example. It is available as a trial, and step 5 is still to be done (DICT-12).

## 1. Check the data

Count the French entries translated into the language:

```
gunzip -c data-cache/frwiktionary.jsonl.gz | grep -F '"lang_code": "fr", "lang"' | grep -cF '"lang_code": "prs"'
```

As a guide, about 5,000 common words are needed to be useful. With less, look for another source (step 3).

**Dari:** in the whole source, only 13 French entries have a Dari (`prs`) translation, but 5,431 have a Persian (`fa`) one. Dari and Iranian Persian share most of their written vocabulary, but not all of it, so Persian data is a starting point that a Dari speaker must review.

## 2. Configure it

1. `tools/config.ts`, `LANGS`: add the language and the source codes to read, in order of preference.

   ```ts
   prs: ['prs', 'fa'],
   ```

2. `src/i18n/*.json`: add its name, `"lang.prs"`, in **every** interface language.
3. `src/i18n/index.ts`: add its own name to `OWN_NAMES`, and add it to `RTL` if it is written right to left.
4. `src/core/normalize.ts`: unify letters that people type in different ways. Persian and Arabic *yeh* and *kaf* are already unified.
5. `tools/tidy.ts`: add the script of the language, and clean what is untidy in the source. If words can be typed in another script, as with pinyin, add it to `otherSpellings`.
6. `src/core/phonetic.ts`: optional. Look for a library first; otherwise add a few rules for letters that sound the same. Without this, typo tolerance still works.
7. `data-overrides/blocked.json`: add blocked words, written by someone who speaks the language.
8. `tests/quality/*.json`: add at least 15 realistic misspellings.

   Add the language to `UNREVIEWED` as well, until step 5 is done.

## 3. Fill the gaps

If coverage is too low:

- **Write words by hand** in `data-overrides/<language>.txt`, one per line: `French|part of speech|word/word`. A single word goes with the main meaning in the source. If that is not the everyday one, end the line with `/`: the meaning is then "not specified". The build lists the lines it cannot match.
- **Leave out unsuitable words** from the source, as `data-overrides/prs-iranian.json` does for words used in Iran but not in Afghanistan.
- **Add a source** as a new step in `tools/`: check its licence, convert it to the extract format and link it to French meanings.

What we found for Dari in December 2026:

| Source | Result |
|---|---|
| French Wiktionary, Persian | Used, without 80 or so Iranian-only words |
| Hand-written list | Used: 471 entries written by AI from general knowledge, **not reviewed** |
| [English-Dari Kindle dictionary](https://github.com/waseelak/english-dari-kindle-dictionary) (MIT) | Not used: 100 words, and also awaiting review by speakers |
| [English Wiktionary, Persian](https://kaikki.org/dictionary/Persian/) (CC BY-SA) | Used for the words it labels as Dari: 180 lines added to `prs.txt`, matched to French by AI, and 77 hand-written lines supported. Archaic, offensive and most colloquial words were left out |
| [Wilson English-Dari Dictionary](https://www.webonary.org/dari/) (© SIL International) | Not used: no open licence found, so written permission is needed. The best source to ask for |
| [shahabahreini English-Persian](https://github.com/shahabahreini/English-Persian-Dictionary) (MIT) | Not used: Iranian Persian, partly written by AI, and the terms of its original database are unknown |
| [Semnan University English-Persian](https://github.com/semnan-university-ai/English-Persian-Word-Database) (Apache 2.0) | Not used: Iranian Persian, and the origin of its words is not stated |
| Open Dari-French dictionary | None found |

A word list from a school board or community organization, with written permission, would be the best addition.

## Coverage in December 2026

Measured on the 5,000 French words translated into the most languages.

| Language | French entries | Coverage | Status |
|---|---|---|---|
| Portuguese | 28,190 | 98% | Trial |
| Russian | 26,576 | 95% | Trial |
| Romanian | 12,212 | 85% | Trial |
| Ukrainian | 11,997 | 74% | Trial |
| Chinese (Mandarin) | 11,957 | 74% | Trial |
| Persian | 5,431 | 52% | Trial |
| Vietnamese | 4,983 | 48% | Trial |
| Haitian Creole | 1,073 | 14% | Not enough data |
| Kabyle | 879 | 11% | Not enough data |
| Wolof | 348 | 5% | Not enough data |

Everyday words missing from the source were added by hand for Vietnamese (181 entries), Persian (116), Ukrainian (89) and Chinese (65).
These lists, the blocked words and the test misspellings were written by AI and need the same review as the source words.

## 4. Build and check

```
npm run data
npm test
```

## 5. Review before release

A fluent speaker, ideally a teacher, checks:

- the 200 most common words;
- the blocked words;
- the display on Windows, Mac and Chromebook, including letter shapes and direction;
- for Dari, words that differ from Iranian Persian.

Until this is done, do not publish the language. Exam use depends on trustworthy translations.

## Adding an interface language

Every dictionary language also has an interface; a unit test checks it. Copy `src/i18n/en.json`, translate it, and register it in `src/i18n/trial.ts`. Do the same for the game in `src/review/texts-trial.json`. Once a fluent speaker has reviewed it, move it from `trial.ts` to `TEXTS` and `UI_LANGS` in `src/i18n/index.ts`.
