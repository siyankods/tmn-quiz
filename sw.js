// Offline support: the page and data are network-first (updates arrive when online),
// schemes and fonts are cache-first. Bump CORE when index.html or data.js change.
const CORE = 'tmn-core-v2';
const IMG = 'tmn-img-v1';
const FONTS = 'tmn-fonts-v1';
const CORE_FILES = ['./', 'index.html', 'data.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE).then(c => c.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  const keep = [CORE, IMG, FONTS];
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => !keep.includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) (await caches.open(name)).put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  try {
    const res = await fetch(req);
    if (res && res.ok) (await caches.open(CORE)).put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await caches.match(req, {ignoreSearch: true});
    if (hit) return hit;
    if (req.mode === 'navigate') return caches.match('index.html');
    throw err;
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.includes('/img/') || url.pathname.includes('/icons/')) e.respondWith(cacheFirst(req, IMG));
    else e.respondWith(networkFirst(req));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(req, FONTS));
  }
});
