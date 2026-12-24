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
