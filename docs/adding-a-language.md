# Adding a language

Adding a dictionary language needs configuration, a data build and a human review. App code does not change.
Dari (`prs`) is used as the example because it is planned (DICT-12).

## 1. Check the data

Count the French entries translated into the language:

```
gunzip -c data-cache/frwiktionary.jsonl.gz | grep -F '"lang_code": "fr", "lang"' | grep -cF '"lang_code": "prs"'
```

As a guide, about 5,000 common words are needed to be useful. With less, look for another source (step 3).

**Dari:** in a sample of 45,508 translated French entries, only 6 had Dari (`prs`), but 3,197 had Persian (`fa`). Dari and Iranian Persian share most of their written vocabulary, but not all of it, so Persian data is a starting point that a Dari speaker must review.

## 2. Configure it

1. `tools/config.ts`, `LANGS`: add the language and the source codes to read, in order of preference.

   ```ts
   prs: ['prs', 'fa'],
   ```

2. `src/i18n/*.json`: add its name, `"lang.prs"`, in **every** interface language.
3. `src/i18n/index.ts`, `RTL`: add it if it is written right to left (`prs` is already there).
4. `src/core/normalize.ts`: unify letters that people type in different ways. Persian and Arabic *yeh* and *kaf* are already unified.
5. `src/core/phonetic.ts`: optional. Look for a library first; otherwise add a few rules for letters that sound the same. Without this, typo tolerance still works.
6. `data-overrides/blocked.json`: add blocked words, written by someone who speaks the language.
7. `tests/quality/*.json`: add at least 15 realistic misspellings.

## 3. Fill the gaps

If coverage is too low, add a source as a new step in `tools/`: check its licence, convert it to the extract format and link it to French meanings. Options for Dari:

- English Wiktionary's Persian entries, which label some words as Dari ([Kaikki extract](https://kaikki.org/dictionary/Persian/)). They link to English, so they reach French indirectly.
- A word list from a school board or community organization, with written permission.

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

This is separate and optional. Copy `src/i18n/en.json`, translate it, and register it in `TEXTS` and `UI_LANGS` in `src/i18n/index.ts`.
