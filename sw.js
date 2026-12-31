// Lets the site open with a poor connection. Always tries the internet first, so updates show straight away.
const CACHE = 'dalwa-v14';
const CORE = ['./', 'styles.css', 'config.js', 'menu.js', 'live.js', 'track.js', 'start.js', 'motion.js', 'order.js', 'sauce.js', 'app.js', 'assets/logo.svg', 'photos/bowl.webp', 'photos/load-7.webp', 'assets/doodles.svg', 'assets/doodles-light.svg', 'assets/squiggle.svg', 'assets/skyline.svg', 'assets/street.svg', 'assets/fonts/shrikhand-latin.woff2', 'assets/fonts/montserrat-latin.woff2', 'assets/fonts/montserrat-latin-ext.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('dalwa-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\/admin\.|\.mp4$/.test(u.pathname)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
