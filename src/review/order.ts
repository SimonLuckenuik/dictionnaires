import type { ReviewWord } from './types.ts';

/** Which word comes next, from the daily totals of everyone's answers. */
export const idOf = (w: ReviewWord) => `${w.fr}|${w.pos}|${w.tr}`;

/** Same as APPROVALS in worker/index.ts. */
const APPROVALS = 3;
/** After this many opinions, a word that is still disputed needs a person's decision, not more answers. */
const ENOUGH = 5;
/** Splits the words in two: those that others have started, closest to a decision first, then the untouched ones. */
export function arrange(words: ReviewWord[], csv: string): ReviewWord[][] {
  const counts = new Map<string, [ok: number, fix: number]>();
  const text = '"((?:[^"]|"")*)"';
  for (const [, fr, pos, tr, ok, fix] of csv.matchAll(new RegExp(`^\\w+,${text},([^,]*),${text},(\\d+),(\\d+),`, 'gm')))
    counts.set([fr, pos, tr].join('|').replaceAll('""', '"'), [Number(ok), Number(fix)]);
  const started: [word: ReviewWord, opinions: number][] = [];
  const untouched: ReviewWord[] = [];
  for (const w of words) {
    const [ok, fix] = counts.get(idOf(w).replace(/\s+/g, ' ')) ?? [0, 0];
    if (!ok && !fix) untouched.push(w);
    else if (ok + fix < ENOUGH && (fix || ok < APPROVALS)) started.push([w, ok + fix]);
  }
  return [started.sort((a, b) => b[1] - a[1]).map(([w]) => w), untouched];
}

const POOL = 36;
/**
 * A random word among the first ones left, so that people review the same words, in different orders.
 * French words answered since position `since`, or on the table, wait until nothing else is left.
 */
export function pick(groups: ReviewWord[][], done: Record<string, unknown>, since: number, table: (ReviewWord | undefined)[] = []): ReviewWord | undefined {
  const recent = new Set(Object.keys(done).slice(since).map((id) => id.split('|')[0]!));
  for (const w of table) if (w) recent.add(w.fr);
  for (const avoid of [recent, new Set<string>()])
    for (const words of groups) {
      const word = pickIn(words, (w) => idOf(w) in done || table.includes(w) || avoid.has(w.fr));
      if (word) return word;
    }
}
function pickIn(words: ReviewWord[], refuse: (w: ReviewWord) => boolean): ReviewWord | undefined {
  const pool: ReviewWord[] = [];
  for (const w of words) {
    if (refuse(w)) continue;
    if (pool.push(w) === POOL) break;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

export interface Progress { seen: number; approved: number }
export function readProgress(csv: string): Record<string, Progress> {
  const lines = csv.split('\n').slice(1).map((l) => l.split(','));
  return Object.fromEntries(lines.filter((l) => l.length > 3).map(([lang, , seen, approved]) => [lang, { seen: Number(seen), approved: Number(approved) }]));
}
