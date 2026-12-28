// Netzwerk zuerst (immer neueste Version), offline aus dem Cache.
// Der Cache wird nur beim Installieren gefüllt, damit alle Dateien zur selben Version gehören: CACHE bei jeder Version hochzählen.
const CACHE = 'laufliste-v6-2';
const ASSETS = ['./', 'index.html', 'style.css', 'app.js', 'gcal.js', 'update.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const key = new URL(req.url).pathname;
  const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  const cached = () => caches.match(key);
  // Schlechtes Netz: nach 3 Sekunden mit der gespeicherten Version starten
  const slow = new Promise(r => setTimeout(r, 3000)).then(cached).then(c => c || net);
  e.respondWith(Promise.race([net.then(async res => res.ok ? res : (await cached()) || res), slow]).catch(async () => (await cached()) || Response.error()));
});
