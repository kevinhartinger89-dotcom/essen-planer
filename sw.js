// Offline-Unterstützung. Bei Änderungen an der App VERSION hochzählen.
const VERSION = 'v17';
const CORE = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/data.js', 'js/logic.js', 'js/store.js', 'js/ai.js', 'js/cloud.js', 'js/config.js', 'js/weather.js', 'js/charts.js', 'vendor/supabase-2.120.0.js', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin === location.origin) {
    // App-Dateien: erst Netz (immer aktuell), sonst Cache (offline)
    // Am Browser-Zwischenspeicher vorbei nachfragen, sonst hängt die App bis zu 10 Minuten auf altem Stand
    const fresh = e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' });
    e.respondWith(fetch(fresh).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
  } else if ((url.hostname.endsWith('themealdb.com') || url.hostname.endsWith('wikimedia.org')) && /\.(jpg|jpeg|png|webp)$/i.test(url.pathname)) {
    // Rezeptbilder: aus dem Cache, wenn vorhanden
    e.respondWith(caches.open('bilder').then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { c.put(e.request, r.clone()); return r; }))));
  }
});
