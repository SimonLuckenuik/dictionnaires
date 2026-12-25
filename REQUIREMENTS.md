# Requirements

The single source of truth for what the app must do and what is implemented.
The rules for updating this file are in [AGENTS.md](AGENTS.md#requirements-workflow).

- `[ ]` not implemented, or only partly implemented
- `[x]` implemented and verified
- **(proposed)** suggested during design, not yet explicitly confirmed by the project owner

IDs are permanent: never renumber or reuse them. New items take the next free number in their section.

## Distribution (DIST)

- [x] **DIST-1** Hosted PWA that can be installed and works fully offline after the first visit and language download.
- [x] **DIST-2** The PWA updates itself (app and dictionaries) silently when online: no message, and never during a search.
- [x] **DIST-3** Folder version: copy the folder, double-click the HTML file, and it works from `file://` without a server or network.
- [x] **DIST-4** Single-file version: one HTML file with a reduced vocabulary embedded. (proposed)
- [ ] **DIST-5** Folder and single-file versions show a notice when a newer version is available online. They cannot replace their own files. (proposed)
- [x] **DIST-6** A clear message explains what to do when the `data` folder or a language pack is missing. (proposed)
- [ ] **DIST-7** Works on Windows, macOS and ChromeOS. Check this only after testing on a real device for each.
  - *Status:* tested on Windows in Chrome and Edge. Mac and Chromebook not tested.
- [x] **DIST-8** The PWA is published automatically on Cloudflare, from the latest release.
- [x] **DIST-9** The ZIP and single-file versions are published as downloads with each release. (proposed)
- [x] **DIST-10** Name and version number shown at the bottom of the app, centered. The version is raised at each release.
- [x] **DIST-11** The PWA downloads the dictionaries in the background, with a progress bar above the version number; it is usable meanwhile.

## Dictionaries (DICT)

- [x] **DICT-1** Look up a word and find its equivalent in another language.
- [x] **DICT-2** Support many languages, both left-to-right and right-to-left.
- [x] **DICT-3** First languages: French, English, Spanish and Arabic. (proposed)
- [x] **DICT-4** Translations are grouped by meaning, so *avocat* (fruit) and *avocat* (lawyer) stay separate. (proposed)
- [x] **DICT-5** Pairs without direct data go through French by meaning and are labelled as indirect. Translations whose meaning is unknown are shown as such and never used for indirect results. (proposed)
- [x] **DICT-6** Entries show definition, part of speech, gender and pronunciation when available. (proposed)
- [x] **DICT-7** Users choose which language packs to download in the PWA. (proposed)
- [x] **DICT-8** Adding a language needs only configuration, data and translated names, not changes to the interface code. (proposed)
- [x] **DICT-9** Vulgar and sexual entries are filtered out when packs are built, by the labels of the source and by the content of definitions. Health, consent, orientation and law words are kept.
- [x] **DICT-10** Quebec usage is labelled when the source identifies it. (proposed)
- [x] **DICT-11** Sources and licences are shown in the app. (proposed)
- [x] **DICT-14** Quebec and Canadian words are always included, even when rare or untranslated (*dépanneur*, *tuque*, *cégep*). (proposed)
- [x] **DICT-16** Keep as many words as possible: every French word in the source, except proper nouns without a translation. The single-file version has a reduced vocabulary.
- [x] **DICT-15** The French-only exam edition includes common French words that have no translation in the source. (proposed)
- [ ] **DICT-12** Support Dari.
  - *Status:* available as an unreviewed trial: Persian data without the main Iranian-only words, plus 471 entries written by AI and 180 taken from the words that English Wiktionary labels as Dari. Needs review by a Dari speaker, then inclusion in the exam edition.
- [ ] **DICT-19** Support the most common first languages of a Quebec school board: Mandarin Chinese, Portuguese, Russian, Persian, Romanian, Ukrainian and Vietnamese.
  - *Status:* available as unreviewed trials. Each needs a review by a speaker, then inclusion in the exam edition. Everyday words missing in Vietnamese, Persian, Ukrainian and Chinese were added in lists written by AI.
- [ ] **DICT-20** Support Haitian Creole, Kabyle and Wolof.
  - *Status:* not started. The source covers only 14%, 11% and 5% of the 5,000 most translated words, and no dictionary with a suitable licence was found.
- [x] **DICT-17** Languages not yet reviewed by a speaker show a notice, and are left out of the exam editions. (proposed)
- [x] **DICT-18** Free licences: GPL 3.0 or later for the code, CC BY-SA 4.0 for the dictionaries. Licence texts are included in the ZIP downloads.
- [x] **DICT-13** How to add a language is documented.

## Ministry exams (EXAM)

Sources: [Info-Sanction 21-22-11](docs/reference/info-sanction-21-22-11-outils-numeriques.md) and [guidelines for allophone students](docs/reference/balises-eleves-allophones.md).
The school decides what is allowed and controls the devices. The app must make approval easy, and never claims to be approved.

- [x] **EXAM-1** Works fully offline, and cannot share, save online, communicate or browse.
- [x] **EXAM-2** Bilingual exam edition: word-for-word translation, **without definitions**, for allophone students. Applies to every language, including Dari.
- [x] **EXAM-3** French-only exam edition: definitions in French, with **no translation of any kind**, for the French exams.
- [x] **EXAM-4** Exam editions do not contain the forbidden content at all, so students cannot switch it back on. (proposed)
- [x] **EXAM-5** No bookmarks or saved searches. Words viewed are kept only in memory for Back and Forward, and disappear on closing, on reloading or with "Tout effacer".
- [x] **EXAM-6** Translates words and expressions only, never sentences or texts.
- [x] **EXAM-7** No encyclopedia: the French-only edition leaves out proper nouns, and nothing links to outside content. (exclusion of proper nouns proposed)
- [x] **EXAM-8** Corrects only the word typed in the search box; no text checking or writing assistance.
- [x] **EXAM-9** Same search and layout as the everyday version, because students must already use the tool in class.
- [x] **EXAM-10** The exam edition's name and version are always visible, so a supervisor can verify it at a glance. (proposed)
- [x] **EXAM-11** Read aloud is off in exam editions, because it may count as an adaptation measure. (proposed)
- [x] **EXAM-14** Practice mode in the everyday version, with the rules of either exam edition. It is clearly marked as practice: real exams need the exam editions, because a student can leave this mode.
- [ ] **EXAM-12** Second-language exam edition: translation plus articles in the language being evaluated (definitions, pronunciation, synonyms, conjugation). (proposed)
- [ ] **EXAM-13** One-page sheet for school administrators: what each edition contains and which exams it suits. (proposed)

## Dictionary production (DATA)

- [x] **DATA-1** Creating and updating dictionaries is scripted as much as possible.
- [x] **DATA-2** One command runs everything: download, extract, filter, build, validate and report. (proposed)
- [ ] **DATA-3** A scheduled job rebuilds the data and opens a pull request with a summary of changes; a person approves it. (proposed)
- [x] **DATA-4** Manual corrections and blocked words live in versioned files and are reapplied on every build. (proposed)
- [x] **DATA-5** The build fails if entries drop sharply, a pack is invalid or too large, a blocked word appears, or search quality falls below target. (proposed)
- [x] **DATA-6** Each pack records its source, source date, licence and version. (proposed)

## Search (SRCH)

Goal: a child who misspells a word still finds it.

- [x] **SRCH-1** Tolerate typos: missing, extra, wrong or swapped letters (`elehpant` → *éléphant*).
- [x] **SRCH-2** Suggestions appear while typing. (proposed)
- [x] **SRCH-3** Ignore case, accents, ligatures, apostrophe style and hyphens (`ecole` → *école*, `coeur` → *cœur*). (proposed)
- [x] **SRCH-4** Match by sound, with rules for each language (`farmasi` → *pharmacie*, `kestion` → *question*). (proposed)
- [ ] **SRCH-5** Find the base word from an inflected form (`chevaux` → *cheval*, `mangeait` → *manger*). (proposed)
  - *Status:* works for French only.
- [x] **SRCH-6** Arabic: ignore vowel marks and unify letter variants such as alef forms. (proposed)
- [x] **SRCH-7** Rank exact matches first, then combine closeness with word frequency. (proposed)
- [x] **SRCH-8** Show "Did you mean…?" for approximate matches; never silently replace what was typed. (proposed)
- [x] **SRCH-9** Search both languages of the selected pair and show which one matched. (proposed)
- [ ] **SRCH-10** Quality test set of realistic child misspellings per language. Initial target: the right word is in the top 5 for at least 90%. (proposed)
  - *Status:* 2026-12, full dictionary: French 95%, English 94%, Spanish 100%, Arabic 87%. Searching with French: English 92%, Arabic 80%; French with English 88%. The test words were made up, not collected from students.
- [ ] **SRCH-11** Suggestions appear within 100 ms on a low-end school Chromebook. (proposed)
  - *Status:* not met. With the processor slowed 4×: 0.25–0.7 s per search, and about 12 s to open the full dictionary (2 s at normal speed).
- [x] **SRCH-12** Chinese: search by pinyin, with or without tones (`xuexiao` → *学校*), and by traditional characters (`學校`). (proposed)
- [x] **SRCH-13** Vietnamese: search without tone marks (`truong` → *trường*). (proposed)

## Word information (INFO)

Inspired by WordReference, which some schools use. Its forums are left out: they need a connection and involve communication.

- [ ] **INFO-1** Verb conjugation tables. (proposed)
- [ ] **INFO-2** Expressions and compound words listed under the main word (*pomme de terre* under *pomme*). (proposed)
- [ ] **INFO-3** Synonyms and antonyms. (proposed)
- [ ] **INFO-4** Example sentences suited to children. Not in the bilingual exam edition. (proposed)
- [ ] **INFO-5** Main translations clearly separated from less common ones. (proposed)

## Interface (UI)

- [x] **UI-1** Interface available in several languages, starting with French, English and Spanish.
- [x] **UI-2** Arabic interface, with the full layout mirrored right-to-left. (proposed)
- [x] **UI-3** Mixed-direction text displays correctly: each word carries its own direction. (proposed)
- [x] **UI-4** Interface language is independent of the dictionary languages. (proposed)
- [x] **UI-13** The interface exists in the language of every dictionary. Translations that no speaker has reviewed say so in the footer, next to the version, and are not in the exam editions.
- [x] **UI-14** The dictionaries follow the interface language: choosing Vietnamese gives French and Vietnamese. On the first visit, they follow the languages of the device. Once the user has chosen dictionaries, they no longer change by themselves.
- [x] **UI-5** Simplified display mode for primary school. (proposed)
- [x] **UI-6** Preferences are remembered on the device where the browser allows it. (proposed)
- [x] **UI-7** Original logo, used for the favicon, installed app and page header.
- [x] **UI-8** Display settings stay discreet: one icon opens the interface language, text size, colours (light, dark, contrast), font, spacing, simple display and mode. The first colours follow the device; the user's choice is then kept.
- [x] **UI-15** While the dictionary loads, the footer says so, and nothing moves on the page. Someone who types before the end sees that it is loading, not that the word is missing.
- [x] **UI-12** Adapts to phones, tablets and computers. Narrow screens use the full width and fold the list once a word is open. Verified from 320 to 1280 px, with text at 100% and 200%.
- [x] **UI-10** Language menus show each name in the interface language, in French and in the language itself: *Spanish (espagnol, Español)*.
- [x] **UI-9** After following a translation, a button names the way back (*Retour à « maison »*). The browser's own Back and Forward also work.
- [x] **UI-11** Browse the search results from the open word: position in the list and the name of each neighbour. There is no button when there is no neighbour. This adds no steps to the way back.

## Accessibility (A11Y)

- [ ] **A11Y-1** WCAG compliant. Target level: 2.2 AA. (level proposed)
  - *Status:* automated checks (axe with WCAG 2.2 AA, Lighthouse 100) find no problems; needs manual testing.
- [x] **A11Y-2** Everything is usable by keyboard alone, with visible focus. (proposed)
- [ ] **A11Y-3** Works with NVDA, JAWS, VoiceOver and ChromeVox; result counts are announced. (proposed)
  - *Status:* not tested with real screen readers.
- [x] **A11Y-4** Every word is marked with its language so screen readers pronounce it correctly. (proposed)
- [x] **A11Y-5** Usable at 400% zoom; light, dark and high-contrast modes. (proposed)
- [x] **A11Y-6** Adjustable text size, spacing and font for dyslexia and reading difficulties. (proposed)
- [x] **A11Y-7** Read words aloud with voices available on the device. (proposed)
- [ ] **A11Y-8** Respects the reduced-motion setting. (proposed)
  - *Status:* written, not tested.
- [x] **A11Y-9** Automated accessibility checks run on every change. (proposed)
  - *Status:* in the GitHub "Tests" workflow, which runs on every change.
- [x] **A11Y-10** Works for colour-blind people: colour is never the only cue, and contrast is tested in every theme for red-, green- and blue-blindness.

## Validation game (VAL)

A separate page at `/valider/`, for speakers of the languages that no one has reviewed. It is only on the website: the dictionary itself and the exam editions do not contain it.

- [x] **VAL-1** Lists every dictionary that needs reviewing; a language added to `UNREVIEWED` appears by itself.
- [x] **VAL-2** Shows one word at a time (French, definition, translation) with three answers: right, to correct (suggestion optional), I don't know. The next word comes by itself. A slip can be undone.
- [x] **VAL-11** Cards show that they can be swiped: arrows on both sides, and a hand with a short demonstration until the player has swiped once. With reduced motion, nothing moves.
- [x] **VAL-3** Never asks the same translation twice on a device. The same French word does not come back during a session, even with another translation, unless nothing else is left. After the words of VAL-9, doubtful AI-written words come first, then the other AI-written words, then the most common ones, in an order that differs between people.
- [x] **VAL-4** Each answer adds a tile to a mosaic, unique to each language and level, with small animations and a celebration when it is complete. Finished mosaics are shown small at the bottom of the home page. "I don't know" adds nothing and costs nothing.
- [x] **VAL-5** Speakers can propose a missing word and its translation; the page says when the word already exists.
- [ ] **VAL-6** Answers go to a Cloudflare D1 database and wait on the device while there is no connection. The game never shows other people's answers.
  - *Status:* tested with the real database; not online yet.
- [ ] **VAL-7** A public, read-only CSV file (`/valider/bilan.csv`, or `bilan-vi.csv` for one language) gives, for each word, how many people approved it, found an error or suggested something. Texts typed by players are not in it, because anyone can write anything; `npm run validation` shows them. The file is made once a day. Nothing enters the dictionaries without a person's decision.
  - *Status:* tested with the real database; not online yet.
- [x] **VAL-12** The home page puts first, under "For you", the languages the person probably speaks: from the page language, the languages already played, the dictionaries used and the device. A device in Persian also gets Dari.
- [ ] **VAL-9** Words that other people have started to review come first, those closest to a decision before the others, so that they are settled quickly. Words that are approved, or that have 5 answers, are no longer shown. The game never says why a word is shown. Without the daily totals, it works in the order of VAL-3.
  - *Status:* tested locally, not online yet.
- [ ] **VAL-10** The home page shows, for each dictionary, how many words were seen and approved by everyone. The same figures are in a public file, `/valider/statistiques.csv`.
  - *Status:* tested locally, not online yet.
- [x] **VAL-8** Works by touch, mouse and keyboard, on phones and computers, in every interface language, and respects reduced motion.

## Privacy (PRIV)

- [x] **PRIV-1** No accounts, tracking or analytics; searches never leave the device. (proposed)
- [x] **PRIV-2** The validation game sends only the answers and a random device number: no name, email or account. It says so before starting.

## Open questions

- Must browsers older than Chrome 111 / Safari 16.4 / Firefox 128 be supported? The prototype uses Tailwind 4, which needs these versions; supporting older ones means moving to 3.4.
- Which languages come first, and which come next?
- Is typo-tolerant search allowed in the primary French exams? The ministry allows it explicitly for secondary, but does not mention it for primary.
- Is there a newer version of Info-Sanction 21-22-11? The guide for 2026-2027 should be checked.
- Who can review Dari words?
- Who reviews the content filter and a sample of the translations?
- What are the app's final name and web address? Choose the address before launch: installed apps and downloaded packs are tied to it.
- Which word-frequency sources can be used for English, Spanish and Arabic? Lexique (CC BY-SA 4.0, licence to confirm) is the candidate for French.
