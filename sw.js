/* Service worker для «Математика 5–6 класс»
   Стратегия:
   - HTML (навигация) — network-first с фолбэком на кэш;
   - статика (иконки, manifest, svg) — cache-first.
   Меняйте CACHE_VERSION при каждом обновлении приложения. */

const CACHE_VERSION = 'math56-v1';
const HTML_CACHE = CACHE_VERSION + '-html';
const STATIC_CACHE = CACHE_VERSION + '-static';

const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      // Не падаем, если какого-то файла нет
      await Promise.all(PRECACHE.map(url => cache.add(url).catch(() => null)));
      const htmlCache = await caches.open(HTML_CACHE);
      await htmlCache.add('./index.html').catch(() => null);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(k => k !== HTML_CACHE && k !== STATIC_CACHE)
          .map(k => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isHTML =
    req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html');

  if (isHTML) {
    event.respondWith(networkFirstHTML(req));
    return;
  }

  event.respondWith(cacheFirstStatic(req));
});

async function networkFirstHTML(req) {
  const cache = await caches.open(HTML_CACHE);
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.ok) cache.put(req, fresh.clone());
    return fresh;
  } catch (err) {
    const cached = await cache.match(req);
    if (cached) return cached;
    // Фолбэк — главная страница
    const fallback = await cache.match('./index.html');
    if (fallback) return fallback;
    throw err;
  }
}

async function cacheFirstStatic(req) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.ok) cache.put(req, fresh.clone());
    return fresh;
  } catch (err) {
    // Ничего не поделать
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}