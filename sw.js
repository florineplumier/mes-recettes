// Garde le site utilisable sans réseau : réseau d'abord, copie locale en secours.
const CACHE = 'recettes-1';
const BASE = [
  './',
  'index.html',
  'style.css',
  'js/moteur.js',
  'js/outils.js',
  'js/donnees.js',
  'js/synchro.js',
  'js/vues.js',
  'js/semaine.js',
  'js/fiche.js',
  'js/formulaires.js',
  'js/demarrage.js',
  'manifest.webmanifest',
  'suggestions.json',
  'icones/icone-180.png'
];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)));
});
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))
      .then(() => self.clients.claim())
  )
);
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(r => {
        if (r.ok) {
          const copie = r.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copie)));
        }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
