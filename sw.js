// Offline-Unterstützung. Bei Änderungen an der App VERSION hochzählen.
const VERSION = 'v48';
const CORE = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/data.js', 'js/logic.js', 'js/store.js', 'js/ai.js', 'js/cloud.js', 'js/config.js', 'js/charts.js', 'js/icons.js', 'js/media.js', 'vendor/supabase-2.120.0.js', 'manifest.webmanifest', 'icons/icon-192.png', 'fonts/wir-bricolage.woff2', 'assets/wach.mp4'];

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

// Push-Nachrichten (Topfgucker): anzeigen und beim Antippen die App an der richtigen Stelle öffnen
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data?.text() || '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Essensplaner', { body: d.body || '', tag: d.tag || 'essen', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ type: 'open', url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
