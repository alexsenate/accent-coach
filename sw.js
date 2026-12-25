// sw.js — cache the shell so the installed app opens without a connection.
const CACHE = 'accent-coach-v1';
const SHELL = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './js/main.js', './js/analyze.js', './js/dsp.js', './js/audio.js',
  './js/lexicon.js', './js/phones.js', './js/speech.js', './js/store.js', './js/ui.js',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  // Network first for the document so an update is picked up; cache first for
  // everything else, since the shell changes only on release.
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request).then((r) => {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
        return r;
      }).catch(() => caches.match('./index.html').then((r) => r || Response.error()))
    );
    return;
  }
  e.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((r) => {
      if (r.ok && new URL(request.url).origin === location.origin) {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
      }
      return r;
    }).catch(() => hit))
  );
});
