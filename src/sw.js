// Service worker: keeps all files of the game on the device so that it starts offline.
// vite.config.ts fills in the version and the files. Any changed file changes the version, which makes browsers update.
const PREFIX = 'pop-patisserie-';
const CACHE = `${PREFIX}__VERSION__`;
const FILES = __FILES__;

addEventListener('install', (e) => {
  // Bypasses the HTTP cache, which could mix files of two versions. If one file fails, the old version stays.
  e.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    // Safe during a game: the page has loaded all of its code, and shows the new version at its next start.
    .then(() => skipWaiting()));
});

addEventListener('activate', (e) => {
  // Other apps may share the origin, so delete only our own caches.
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))));
});

addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(registration.scope)) return;
  const path = url.pathname.slice(new URL(registration.scope).pathname.length);
  const file = path === '' || path === 'index.html' ? './' : path;
  if (!FILES.includes(file)) return;
  e.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(new URL(file, registration.scope), { ignoreVary: true }))
    .then((cached) => cached ?? fetch(e.request)));
});
