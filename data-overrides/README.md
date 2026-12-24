# Manual corrections

Applied on every data build. Never edit files in `packs/`.

- `blocked.json`: words never shown, per language. Matching ignores case and accents and applies to the whole word or expression.
- `blocked-definitions.json`: patterns that remove a French definition and its translations, for sexual content that the source does not label. `keep` lists words never filtered: health, puberty, consent, orientation, law.
- `remove-links.json`: wrong translations to drop, as `["French word", "language", "translation"]`.
