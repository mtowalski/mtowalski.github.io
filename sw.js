self.importScripts('/assets/js/data/swcache.js');

const cacheName = 'browser-research-1797462523';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName)
    .then(cache => cache.addAll(resource))
    .then(() => self.skipWaiting()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.status !== 206) await cache.put(request, response.clone());
    return response;
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key !== cacheName && /^(browser-research-|chirpy-\d{8}\.\d{4}$)/.test(key))
      .map(key => caches.delete(key))
  )));
});
