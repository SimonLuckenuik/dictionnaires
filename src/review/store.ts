import { idOf } from './order.ts';
import type { Answer } from './types.ts';

/** Progress and unsent answers, kept on this device only. */
interface Saved {
  device: string;
  ui?: string;
  /** The player has swiped a card: no more demonstration. */
  swiped?: boolean;
  /** For each language, the words already seen: 1 when a tile was laid, 0 for "I don't know". */
  done: Record<string, Record<string, 0 | 1>>;
  queue: Answer[];
}
const KEY = 'word-mosaic';
/** Set in valider/config.json; empty while no database is connected. */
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

let timer: ReturnType<typeof setTimeout> | undefined;
let sending = false;
/** Sends the waiting answers. They stay in the queue until the server confirms them. */
export async function flush(): Promise<void> {
  if (!API || sending || !saved.queue.length || !navigator.onLine) return;
  sending = true;
  const answers = saved.queue.slice(0, 50);
  let more = false;
  try {
    const response = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device: saved.device, answers }), keepalive: true });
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
