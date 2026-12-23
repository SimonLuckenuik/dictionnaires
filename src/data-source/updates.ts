import { edition } from './loader.ts';

const LONG_AWAY = 10 * 60 * 1000;

/**
 * Keeps the installed app up to date without telling or interrupting anyone. The new version is
 * downloaded in the background, then used when nobody is looking: at opening, when the app is hidden
 * with nothing open, or after ten minutes hidden. Otherwise the browser switches at the next opening.
 */
export function keepUpdated(isIdle: () => boolean): () => void {
  if (edition !== 'pwa' || !('serviceWorker' in navigator)) return () => {};
  let waiting: ServiceWorker | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const use = () => {
    if (!waiting) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    waiting.postMessage('activate');
    waiting = null;
  };
  const onVisibility = () => {
    clearTimeout(timer);
    if (document.visibilityState !== 'hidden') return;
    if (isIdle()) use();
    timer = setTimeout(use, LONG_AWAY);
  };
  document.addEventListener('visibilitychange', onVisibility);
  let check: ReturnType<typeof setInterval> | undefined;
  void navigator.serviceWorker.register('sw.js').then((reg) => {
    // Without a controller this is the first visit: there is no older version to replace.
    if (reg.waiting && navigator.serviceWorker.controller) {
      waiting = reg.waiting;
      if (isIdle()) use();
    }
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing!;
      worker.addEventListener('statechange', () => {
        if (worker.state !== 'installed' || !navigator.serviceWorker.controller) return;
        waiting = worker;
        if (document.visibilityState === 'hidden') onVisibility();
      });
    });
    check = setInterval(() => void reg.update().catch(() => {}), 60 * 60 * 1000);
  });
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    clearTimeout(timer);
    clearInterval(check);
  };
}
