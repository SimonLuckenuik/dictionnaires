# Changelog

User-visible changes to the app and its dictionaries.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org).

Group entries under Added, Changed, Fixed, Removed or Dictionaries, and cite requirement IDs where useful, for example `(SRCH-1)`.

## [Unreleased]

## [0.7.2] - 2026-12-28

### Fixed

- The loading message is now at the bottom of the page, so the search box no longer moves (UI-15)
- Typing before the dictionary has finished loading no longer says that no word was found (UI-15)

## [0.7.1] - 2026-12-25

### Fixed

- On the home page of the validation game, finished mosaics no longer cover the languages below. They have their own small line at the bottom (VAL-4)

## [0.7.0] - 2026-12-25

### Added

- The validation game now collects the answers. Words that other people have started come first, so that they are settled sooner (VAL-6, VAL-9)
- The game shows how many words everyone has checked in each dictionary, and the results are public in `/valider/bilan.csv` (VAL-7, VAL-10)
- The cards of the validation game show that they can be swiped (VAL-11)
- The interface is available in the language of every dictionary. The eight new translations have not been reviewed yet, and are not in the exam editions (UI-13)
- The dictionaries follow the interface language, and the languages of the device on the first visit, until you choose them yourself (UI-14)
- The validation game puts the languages you probably speak first (VAL-12)

### Fixed

- The validation game no longer shows the same French word several times in a row with different translations (VAL-3)

## [0.6.0] - 2026-12-24

### Added

- More words used in Afghanistan in the Dari dictionary, such as the months, countries and everyday objects. They are not reviewed yet (DICT-12)

## [0.5.0] - 2026-12-24

### Added

- A game to check the words of the languages nobody has reviewed yet, at `/valider/` on the website. Each checked word adds a tile to a mosaic, and missing words can be proposed. Trial version: answers are not collected yet (VAL-1 to VAL-8)
- Seven more languages, as trial versions that no speaker has reviewed yet: Mandarin Chinese, Portuguese, Russian, Persian, Romanian, Ukrainian and Vietnamese. They are not in the exam editions (DICT-19)
- Everyday school words that were missing in Vietnamese, Persian, Ukrainian and Chinese, written by AI and not reviewed yet
- Chinese words can be found by pinyin and by traditional characters (SRCH-12), and Vietnamese words without tone marks (SRCH-13)

### Fixed

- About 1,000 sexual definitions that the filter had missed are removed, some of them on common words such as *jouet* (DICT-9)
- About 20 everyday Dari words that appeared under the wrong meaning

## [0.4.2] - 2026-12-23

### Fixed

- Clicking a result low on the page sometimes did nothing when a word was already open

## [0.4.1] - 2026-12-23

### Changed

- No previous or next button at the ends of the results (UI-11)

## [0.4.0] - 2026-12-23

### Added

- Browse the search results from the open word, with the name of the words before and after (UI-11)
- Exam practice mode in the settings, with the same rules as the exam editions (EXAM-14)

### Changed

- Phones: full width, and the list folds once a word is open. Large text is also laid out better (UI-12)
- All settings are behind one discreet icon, and the first colours follow the device (UI-8)
- The Back and Forward buttons are replaced by a single one that says where it goes, such as *Retour à « maison »* (UI-9)

## [0.3.0] - 2026-12-23

### Added

- Dari, as a trial version that has not been reviewed yet (DICT-12). It is not in the exam editions
- Language menus also show each name in French and in its own language (UI-10)
- Free licences: GPL 3.0 for the code, CC BY-SA 4.0 for the dictionaries (DICT-18)
- Name, version and offline progress at the bottom of the page
- The installed app updates itself without a message, and never during a search (DIST-2)
- Website published automatically: https://dictionnaires.simonluckenuik.workers.dev

## [0.2.0] - 2026-12-23

### Added

- Dictionary between French, English, Spanish and Arabic, with meanings kept separate (DICT-1 to DICT-6)
- Search that tolerates typos and words written as they sound (SRCH-1 to SRCH-9)
- Interface in French, English, Spanish and Arabic, with a simple display (UI-1 to UI-6)
- Reading settings: text size, spacing, font, dark and high-contrast colours, read aloud (A11Y)
- Installable website that works offline, folder version and single-file version (DIST-1 to DIST-4)
- Back and forward between words, and text size and colours always at hand (UI-8, UI-9)
- More than 420,000 French words, including Quebec words (DICT-14, DICT-16)
- Two editions for ministry exams: bilingual without definitions, and French only (EXAM-1 to EXAM-11)
