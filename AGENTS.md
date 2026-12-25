# Project guide

A multilingual, offline-first dictionary for primary and secondary schools in Quebec.
Users look up a word and find its equivalent in another language.

**Status:** working prototype.

| File | Purpose |
|---|---|
| [REQUIREMENTS.md](REQUIREMENTS.md) | What the app must do, and what is implemented |
| [CHANGELOG.md](CHANGELOG.md) | User-visible changes, used for releases |
| [docs/adding-a-language.md](docs/adding-a-language.md) | How to add a language, with Dari as the example |
| [docs/validation/](docs/validation/) | Answers of the validation game: connecting the database and reading the results (in French) |
| [docs/reference/](docs/reference/) | Ministry rules for exams (in French). Read before changing anything in the EXAM section |

## Audience

- **Students, about 6 to 17.** Expect spelling mistakes, early readers, and students still learning French.
- **Students with disabilities**, including users of screen readers, keyboards, zoom and read-aloud.
- **Allophone students**, who may use a bilingual dictionary in ministry exams, without definitions.
- **Teachers and school IT staff**, who install or copy the app onto Windows, Mac and Chromebook devices, often old, shared or offline.

Use plain, short interface text. Content must be suitable for children.

## Requirements workflow

Read REQUIREMENTS.md before changing behaviour.

When the user asks for a new feature or changes an existing one:

1. **Clarify** anything ambiguous that would change what gets built. Do not ask about details with an obvious default.
2. **Document** it in REQUIREMENTS.md, unchecked, before implementing it. Update the existing item if there is one.
3. **Implement** it with tests.
4. **Check the box** only when it is complete and verified. Partial work stays unchecked. If it later breaks or is removed, uncheck or delete it.
5. **Add a line** to CHANGELOG.md under `Unreleased` if users will notice the change.

Remove **(proposed)** once the user confirms an item. Remove open questions once they are answered.
Keep this file current when the stack, structure or commands change.

## Stack

React, TypeScript, Vite, React Aria (accessible components), Tailwind CSS, Vitest, Playwright and axe.
Search uses Talisman (French phonetics) and double-metaphone (English phonetics).
The validation game also uses Motion (animations) and canvas-confetti.
The data build uses pinyin-pro and opencc-js for Chinese; they are not part of the app.

**Look for a library before writing your own code.** Check that it is maintained, works offline, has a compatible licence and suits slow Chromebooks, and compare it on our tests when quality matters. Write it ourselves only when no library fits, and record why below.

| Own code | Why not a library |
|---|---|
| Word search (`core/search.ts`) | Measured 2026-12 on 66,000–80,000 words. MiniSearch had similar accuracy but took 3–6 s to build its index, against 0.4 s. Fuse.js did not finish the test in 55 s |
| Edit distance (`core/distance.ts`) | Needs swapped letters and an early stop; no maintained package found with both |
| Sound rules for the other languages | No suitable package found. Not searched for the languages added in 2026-12: a few rules were enough on our tests |
| Service worker | Must fetch the new packs a user already has before switching versions, and let an open page keep the old ones. Browsers delay a switch while files are being served, so never make the page wait for one |

Do not add Next.js, a state-management library or another UI kit without the user's agreement.

## Commands

Needs Node 23.6 or later and Google Chrome.

```
npm install
npm run data       download, extract, filter, build and check the packs (first run downloads 720 MB)
npm run dev        development server
npm run build      make every edition in dist/
npm test           unit tests, then browser tests (run data and build first)
npm run preview    serve the website version at http://localhost:4173
npm run icons      redraw the PNG icons from public/icon.svg (also update components/Logo.tsx)
npm run lighthouse  Lighthouse check of the website version (report in dist/reports/)
npm run build:site what Cloudflare runs: fetches the website of the latest release
npm run zip        downloads of a release, in dist/release/
npm run quality    search accuracy report, with the missed words
npm run validation what players of the validation game typed, in dist/validation/ (untrusted text)
```

If an intended change makes a pack shrink by more than 5%, review it, then run `node tools/validate.ts --accept`.

| Output | Edition |
|---|---|
| `dist/pwa/` | Website and installable app |
| `dist/pwa/valider/` | Validation game, a separate page of the website |
| `dist/folder/` | Folder to copy, all words |
| `dist/single/` | One file, about 15,000 French entries |
| `dist/exam/` | Two ministry exam editions, one file each: bilingual without definitions, and French only |

## Structure

```
src/
  core/          search, text normalization, pack format; no React or DOM
  data-source/   loads packs; the only code that detects the edition
  components/    React components
  i18n/          interface translations, one file per language; trial.ts lists those no speaker has reviewed
  review/        validation game (`valider/`): own bundle, own texts, never imported by the dictionary
docs/            guides and ministry reference documents
worker/          server code of the validation game (Cloudflare Worker and D1 database)
tools/           scripted pipeline that builds language packs
data-overrides/  manual corrections and blocked words
tests/           end-to-end tests and search-quality test sets
```

## Constraints that are easy to break

- **Exam editions must stay clean.** They are separate builds whose files do not contain forbidden content (definitions or translations). Never rely on hiding it in the interface; only the practice mode of the everyday version does (`exam.ts`), and it says so. No feature may save searches.
- **`file://` must work.** There, `fetch()` of local files, external ES modules and service workers are unavailable. Build the app as one classic script; load packs as classic `.js` files listed in `data/index.js`.
- **The validation game is the exception** to the two rules about the network and interface text below: it works online only, sends answers to `worker/` when `valider/config.json` says so, and keeps its texts in `src/review/texts.ts` so that no other edition contains them.
- **No runtime network dependency.** No CDN, web fonts or remote APIs. The network is only for hosting, pack downloads and update checks.
- **Right-to-left:** use logical CSS (`ms-*`, `pe-*`, `text-start`), never left/right. Set `lang` and `dir` on every dictionary word.
- **No hard-coded interface text:** put it in every `src/i18n` file, and that of the game in `src/review/texts.ts` and `texts-trial.json`. Unreviewed translations (`src/i18n/trial.ts`) say so in the footer and are not in the bundle of the exam editions (`vite build --mode examen`).
- **Search indexes are built in `tools/`,** using the same normalization code from `core` as the app.
- **Browser storage may be unavailable** on `file://`; the app must still work.

## Search design

Run the cheap steps first and merge the results into one ranked list:

1. Normalize the query (case, accents, ligatures, Arabic marks).
2. Exact and prefix matches.
3. Inflected form → base word.
4. Spelling distance, including swapped letters, with the allowance growing with word length.
5. Phonetic key, with rules for each language.
6. Rank by match quality, then word frequency.

Change ranking only with evidence from the search-quality test set. Every reported missed search becomes a test case.

## Dictionary data

- **Main source:** French Wiktionary, extracted by [Kaikki](https://kaikki.org/frwiktionary/rawdata.html) (CC BY-SA). Packs derived from it need attribution and the same licence.
- **Size in 2026-12:** 423,000 French, 139,000 English, 61,000 Spanish and 22,000 Arabic words. About 83% of translations are tied to a meaning; the rest are shown as "meaning not specified".
- **To fill gaps:** [FreeDict](https://freedict.org). Licences vary; check each dictionary before using it.
- **Hand-written words:** `data-overrides/<language>.txt` adds translations to the source, for Dari, Vietnamese, Persian, Ukrainian and Chinese. After a build, check the meaning that single words were tied to; end the line with `/` when it is wrong.
- **Source words are cleaned** in `tools/tidy.ts` (script, stress marks, letter variants). Chinese is shown in simplified characters.
- **Languages in `UNREVIEWED`** (`tools/config.ts`) show a notice in the app and are left out of the exam editions. Remove a language from that list only when a fluent speaker has reviewed it.
- **French is the pivot,** joined by meaning and not by spelling alone.
- Do not commit raw source downloads; they are very large.
- ODict was evaluated and rejected: its browser build needs multithreaded WebAssembly, which does not work from `file://`, and its converters only cover pairs with English.

## Pack format

One pack per language, not per pair. All packs link to French meanings, so twelve languages need twelve packs instead of 132, and any pair can be combined.

| File | Contents | Loaded |
|---|---|---|
| `index.js` | List of packs, build ID, dates | First |
| `fr.js` | French words and search data | At startup |
| `en.js`, `es.js`, `ar.js`… | Words linked to French meanings, and search data | When the language is chosen |
| `fr-forms.js` | Inflected forms | Right after startup |
| `fr-0.js`, `fr-1.js`… | Definitions and pronunciation | When a word is opened; the PWA also downloads them in the background |

- Contents are compact JSON, gzipped, base64-encoded and wrapped in a classic script. The same files serve every edition. See `core/pack.ts`.
- Anything needed at startup must stay small: it decides how long slow Chromebooks take to open.
- Links are positions in the French pack, so packs from one build only work together. Every pack carries the build ID and the app rejects mismatches.
- Keep every pack under 25 MiB (Cloudflare Pages file limit).

## Data pipeline

TypeScript scripts in `tools/`, run by one command: download → extract → filter → apply overrides → build → validate → report.

- Stream the source; never load it whole into memory. Cache downloads and stage results so a rerun repeats only what changed.
- Never edit generated packs by hand. Put corrections in `data-overrides/`.
- Provide a small sample mode for development and tests.

## Hosting

Repository: https://github.com/SimonLuckenuik/dictionnaires (public). Downloads go on GitHub Releases.

Cloudflare (Workers project `dictionnaires`, `wrangler.jsonc`) publishes https://dictionnaires.simonluckenuik.workers.dev after every push to `main`. Its build command is `npm run build:site`, which does not build the app but fetches the website of the latest release. Its deploy command is `npx wrangler deploy`. So **the website changes only when a release is made**.
The dictionary uses no host-specific features, so that moving to Netlify or GitHub Pages only changes the deploy step. The exception is `worker/`, which stores the answers of the validation game: elsewhere, the game goes back to trial mode. Its public CSV must never contain texts typed by players.

## Licences

Code: GPL-3.0-or-later (`LICENSE`). Dictionaries: CC BY-SA 4.0, required by Wiktionary and compatible with GPL 3.0, which matters because some editions put both in one file. New libraries and data sources must be compatible with these: non-commercial licences (NC) are not. `tools/licences.ts` writes `LICENCES.txt` for the downloads.

## Releases

Versions follow [Semantic Versioning](https://semver.org). Release only when the user asks.

GitHub > Actions > Release > Run workflow, or `gh workflow run release.yml -f kind=minor`. It raises the version, dates the `Unreleased` part of CHANGELOG.md, builds, tests, commits, tags and publishes the downloads. Nothing is published if a step fails.

Before starting it, check that `Unreleased` describes the changes in words that schools understand: it becomes the release notes.
