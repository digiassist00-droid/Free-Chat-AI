// FreeChat AI — Service Worker (v1.2.0)
// App-shell cache for fast loading and offline opening. Cross-origin requests
// (AI APIs, image servers, CDN scripts, fonts) always go straight to the network.
const CACHE_VERSION = 'freechat-ai-v1.2.0';
const SHELL = ['/', '/index.html', '/manifest.json', '/favicon.png', '/favicon.svg',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === '/health.json' || url.pathname === '/version.json' || url.pathname === '/sw.js') return; // never cache
  if (req.mode === 'navigate') {
    // network first so updates show up right away; fall back to cache offline
    e.respondWith(fetch(req).then((r) => {
      const copy = r.clone(); caches.open(CACHE_VERSION).then((c) => c.put('/index.html', copy)); return r;
    }).catch(() => caches.match('/index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r && r.ok) { const copy = r.clone(); caches.open(CACHE_VERSION).then((c) => c.put(req, copy)); }
    return r;
  })));
});

// Tapping a "reply is ready" notification: focus the app and open that chat.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const cid = (e.notification.data && e.notification.data.cid) || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if ('focus' in c) { c.postMessage({ type: 'open-chat', cid }); return c.focus(); }
    }
    return self.clients.openWindow('/' + (cid ? '?chat=' + encodeURIComponent(cid) : ''));
  }));
});
