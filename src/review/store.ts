import type { Answer, ReviewWord } from './types.ts';

/** Progress and unsent answers, kept on this device only. */
interface Saved {
  device: string;
  ui?: string;
  /** For each language, the words already seen: 1 when a tile was laid, 0 for "I don't know". */
  done: Record<string, Record<string, 0 | 1>>;
  queue: Answer[];
}
const KEY = 'word-mosaic';
/** Set in valider/config.json; empty while no sheet is connected. */
export const API = document.documentElement.dataset.api ?? '';

function read(): Saved {
  const fresh: Saved = { device: Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join(''), done: {}, queue: [] };
  try {
    return { ...fresh, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>) };
  } catch {
    return fresh;
  }
}
export const saved = read();

export function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage can be full or blocked: the game goes on, without memory.
  }
}

export const idOf = (w: ReviewWord) => `${w.fr}|${w.pos}|${w.tr}`;
export const doneIn = (lang: string) => (saved.done[lang] ??= {});
export const tilesIn = (lang: string) => Object.values(doneIn(lang)).reduce<number>((n, v) => n + v, 0);

export function record(answer: Answer): void {
  if (answer.kind === 'review') doneIn(answer.lang)[idOf({ ...answer, gloss: '' })] = answer.verdict === 'skip' ? 0 : 1;
  saved.queue.push(answer);
  save();
  clearTimeout(timer);
  timer = setTimeout(flush, 5000);
}

/** Takes an answer back. If it was already sent, the next answer to that word replaces it in the summary. */
export function forget(answer: Answer & { kind: 'review' }): void {
  delete doneIn(answer.lang)[idOf({ ...answer, gloss: '' })];
  saved.queue = saved.queue.filter((a) => a !== answer);
  save();
}

const POOL = 36;
/** A random word among the first ones left, so that people review the same words, in different orders. */
export function pick(words: ReviewWord[], lang: string, except: (ReviewWord | undefined)[] = []): ReviewWord | undefined {
  const done = doneIn(lang);
  const pool: ReviewWord[] = [];
  for (const w of words) {
    if (idOf(w) in done || except.includes(w)) continue;
    if (pool.push(w) === POOL) break;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

let timer: ReturnType<typeof setTimeout> | undefined;
let sending = false;
/** Sends the waiting answers. They stay in the queue until the script confirms them. */
export async function flush(): Promise<void> {
  if (!API || sending || !saved.queue.length || !navigator.onLine) return;
  sending = true;
  const answers = saved.queue.slice(0, 50);
  let more = false;
  try {
    // Plain text avoids the preliminary request that Apps Script does not answer.
    const response = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ device: saved.device, answers }), keepalive: true });
    const { ok } = (await response.json()) as { ok?: boolean };
    if (ok) {
      saved.queue = saved.queue.filter((a) => !answers.includes(a));
      save();
      more = saved.queue.length > 0;
    }
  } catch {
    // Kept for the next attempt.
  }
  sending = false;
  if (more) void flush();
}
addEventListener('online', () => void flush());
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && void flush());
void flush();
