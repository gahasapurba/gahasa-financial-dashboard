/*
 * Service worker Gahasa Finance.
 * - Hanya menyimpan kerangka aplikasi (HTML, JS/CSS ber-hash, font, ikon) agar
 *   aplikasi tetap terbuka saat sinyal buruk.
 * - Request ke Supabase (data keuangan, login) TIDAK PERNAH disimpan di cache.
 * Ubah VERSION untuk membuang cache lama.
 */
const VERSION = 'gf-v2';
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', '/theme-init.js', '/favicon.svg', '/manifest.webmanifest'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Data & autentikasi: selalu langsung ke jaringan, tanpa cache.
  if (url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.supabase.com')) return;

  // Navigasi halaman: jaringan dulu (agar versi terbaru), cadangan kerangka saat offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put('/', copy));
          return res;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  // Aset ber-hash, ikon, font: cache dulu.
  const cacheable = (url.origin === self.location.origin && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/theme-init.js'))
    || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (cacheable) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') {
          const copy = res.clone();
          caches.open(ASSETS).then((c) => c.put(req, copy));
        }
        return res;
      })),
    );
  }
});
