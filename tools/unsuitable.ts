import { readFileSync } from 'node:fs';

const { patterns, keep } = JSON.parse(readFileSync('data-overrides/blocked-definitions.json', 'utf8')) as { patterns: string[]; keep: string[] };
const PATTERN = new RegExp(patterns.join('|'), 'iu');
const KEEP = new Set(keep);

/** Whether a French definition has sexual content that the source did not label (DICT-9). Health, law and identity words are kept. */
export const isUnsuitable = (word: string, definition: string): boolean => !KEEP.has(word) && PATTERN.test(definition);
