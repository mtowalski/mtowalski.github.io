self.importScripts('/assets/js/data/swcache.js');

// Keep previously visited articles available offline across deployments.
const cacheName = 'browser-research-offline-v1';
const build = '1797678794';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(resource.map(url => new Request(url, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => /^(browser-research-\d+|chirpy-\d{8}\.\d{4})$/.test(key))
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'get-build') {
    event.source?.postMessage({ type: 'blog-build', build });
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      request.headers.has('Range') || request.cache === 'only-if-cached') return;

  // The homepage is precached as index.html. Ignore tracking parameters on
  // navigations, but preserve query strings on scripts and other resources.
  if (request.mode === 'navigate') {
    url.search = '';
    if (url.pathname === '/') url.pathname += 'index.html';
  }
  event.respondWith(serve(event, url.href));
});

async function serve(event, key) {
  const request = event.request;
  const cache = await caches.open(cacheName).catch(() => null);
  const asset = request.destination === 'image' || request.destination === 'font';
  if (cache && asset) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }

  let response;
  try {
    response = await fetch(request, { cache: asset ? 'default' : 'no-cache' });
  } catch {
    return (await cache?.match(key)) || Response.error();
  }
  // Serve the network response even if the device has no space left to cache it.
  if (cache && response.status === 200 && !response.redirected) {
    event.waitUntil(cache.put(key, response.clone()).catch(() => {}));
  } else if (cache && (response.status === 404 || response.status === 410)) {
    event.waitUntil(cache.delete(key));
  }
  return response;
}
