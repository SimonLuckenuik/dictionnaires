import { edition } from './loader.ts';

/** Registers the service worker and reports when a new version is ready. The user decides when to switch. */
export function watchUpdates(onReady: (apply: () => void) => void): void {
  if (edition !== 'pwa' || !('serviceWorker' in navigator)) return;
  const ready = (worker: ServiceWorker) =>
    onReady(() => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      worker.postMessage('activate');
    });
  void navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) ready(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing!;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) ready(worker);
      });
    });
    setInterval(() => void reg.update().catch(() => {}), 60 * 60 * 1000);
  });
}
