/*
 * Offline support and silent updates. Each version has its own cache. A new version takes over as soon as it
 * is downloaded, but an open page keeps its own files: packs are asked for by version, and the previous cache
 * stays until a page of the new version has started alone.
 */
const VERSION = '__VERSION__';
const SHELL = __SHELL__;
const PACK_VERSION = '__PACK_VERSION__';
/** Files of each language. */
const PACKS = __PACKS__;
const isPack = (url) => url.pathname.includes('/data/') && url.searchParams.has('v');

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' })));
      // Bring along the languages this device already has, so updating never breaks offline use.
      const langs = new Set();
      for (const name of await caches.keys())
        for (const request of await (await caches.open(name)).keys()) {
          const url = new URL(request.url);
          if (isPack(url)) langs.add(/([a-z]+)(-\w+)?\.js$/.exec(url.pathname)[1]);
        }
      const urls = [...langs]
        .flatMap((lang) => PACKS[lang] ?? [])
        .map((name) => new URL(`data/${name}.js?v=${PACK_VERSION}`, self.registration.scope).href);
      for (const url of urls) {
        const known = await caches.match(url);
        if (known) await cache.put(url, known);
        else await cache.add(url);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('message', (event) => {
  if (event.data === 'started') event.waitUntil(removeOldCaches());
});

/** Runs when a page has started. Skipped while another page is open or an update is being downloaded. */
async function removeOldCaches() {
  const { installing, waiting } = self.registration;
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (installing || waiting || pages.length > 1) return;
  for (const name of await caches.keys()) if (name !== VERSION) await caches.delete(name);
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  // The validation game is another page, for people who are online.
  if (url.href.startsWith(`${self.registration.scope}valider`)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(event.request.mode === 'navigate' ? './' : event.request);
      if (cached) return cached;
      const older = isPack(url) && (await caches.match(event.request));
      if (older) return older;
      const response = await fetch(event.request);
      if (response.ok && isPack(url) && url.searchParams.get('v') === PACK_VERSION) await cache.put(event.request, response.clone());
      return response;
    })(),
  );
});
