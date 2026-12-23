import { edition } from './loader.ts';

const LONG_AWAY = 10 * 60 * 1000;

/**
 * Keeps the installed app up to date without telling or interrupting anyone. The service worker
 * (tools/sw-template.js) switches versions by itself, and the next opening uses the new one. For an
 * app that is never closed, the page reloads when it is hidden with nothing open, or hidden for long.
 */
export function keepUpdated(isIdle: () => boolean): () => void {
  if (edition !== 'pwa' || !('serviceWorker' in navigator)) return () => {};
  const worker = navigator.serviceWorker;
  // On a first visit the worker takes control of a page that is already current.
  let current = worker.controller !== null;
  let outdated = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const reload = () => {
    if (outdated && document.visibilityState === 'hidden') location.reload();
  };
  const onVisibility = () => {
    clearTimeout(timer);
    if (document.visibilityState !== 'hidden') return;
    if (isIdle()) reload();
    timer = setTimeout(reload, LONG_AWAY);
  };
  const onChange = () => {
    outdated = current;
    current = true;
    onVisibility();
  };
  document.addEventListener('visibilitychange', onVisibility);
  worker.addEventListener('controllerchange', onChange);
  worker.controller?.postMessage('started');
  let check: ReturnType<typeof setInterval> | undefined;
  void worker.register('sw.js').then((reg) => {
    check = setInterval(() => void reg.update().catch(() => {}), 60 * 60 * 1000);
  });
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    worker.removeEventListener('controllerchange', onChange);
    clearTimeout(timer);
    clearInterval(check);
  };
}
