import { edition, packUrls } from './loader.ts';

export type OfflineState = { status: 'working'; done: number; total: number } | { status: 'ready' } | { status: 'paused' };

/**
 * Website version only: downloads everything these languages need, in the background, so that the
 * dictionary then works offline. The service worker stores each file. Returns a function that stops it.
 */
export function prepareOffline(langs: string[], report: (state: OfflineState) => void): () => void {
  if (edition !== 'pwa' || !('serviceWorker' in navigator)) return () => {};
  let stopped = false;
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
      const urls = await packUrls(langs);
      const missing: string[] = [];
      for (const url of urls) if (!(await caches.match(url))) missing.push(url);
      for (const [i, url] of missing.entries()) {
        if (stopped) return;
        report({ status: 'working', done: urls.length - missing.length + i, total: urls.length });
        const response = await fetch(url, { priority: 'low' });
        if (!response.ok) throw new Error(String(response.status));
        await response.arrayBuffer();
      }
      if (!stopped) report({ status: 'ready' });
    } catch {
      if (!stopped) report({ status: 'paused' });
    } finally {
      running = false;
    }
  };
  void run();
  addEventListener('online', run);
  return () => {
    stopped = true;
    removeEventListener('online', run);
  };
}
