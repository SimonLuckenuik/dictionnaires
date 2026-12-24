import { API } from './store.ts';

/** Reads the lists next to the page. This page is only on the website, so fetch is available. */
const jobs = new Map<string, Promise<unknown>>();
export function load<T>(name: string): Promise<T> {
  let job = jobs.get(name) as Promise<T> | undefined;
  if (!job) {
    job = fetch(`data/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<T>;
    });
    jobs.set(name, job);
    job.catch(() => jobs.delete(name));
  }
  return job;
}

/** The daily totals of everyone's answers, or '' when they cannot be read: the game works without them. */
export async function totals(name: string): Promise<string> {
  if (!API) return '';
  try {
    const response = await fetch(`${name}.csv`, { signal: AbortSignal.timeout(4000) });
    return response.ok && response.headers.get('Content-Type')?.startsWith('text/csv') ? await response.text() : '';
  } catch {
    return '';
  }
}
