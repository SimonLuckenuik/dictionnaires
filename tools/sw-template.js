/* Offline support. Each version has its own cache; a new version waits until the page says it can be used (see updates.ts). */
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
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== VERSION) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(event.request.mode === 'navigate' ? './' : event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok && isPack(url)) await cache.put(event.request, response.clone());
      return response;
    })(),
  );
});
