/** What the validation game reads. Made from the packs by tools/review-lists.ts. */
export interface ReviewWord {
  /** French word, part of speech, translation, and the definition or '' when the meaning is unknown. */
  fr: string;
  pos: string;
  tr: string;
  gloss: string;
}
export interface ReviewLang { lang: string; words: number }

export type Verdict = 'ok' | 'fix' | 'skip';

/** One answer, as sent to docs/validation/Code.gs. */
export type Answer = { lang: string; fr: string; tr: string } & (
  | { kind: 'review'; pos: string; verdict: Verdict; suggestion: string }
  | { kind: 'new'; note: string }
);
