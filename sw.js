// Offline support: precache the whole game, answer from the cache first.
// BUMP THE VERSION ON EVERY RELEASE, otherwise installed copies keep running the old files.
const CACHE = 'cuddle-club-v5';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/base.css',
  'css/juice.css',
  'css/screens.css',
  'css/games-hub.css',
  'css/games-learn.css',
  'css/games-studio.css',
  'css/paint.css',
  'css/love.css',
  'css/park.css',
  'css/fun.css',
  'js/core.js',
  'js/juice.js',
  'js/art-pets.js',
  'js/art-items.js',
  'js/screens-pets.js',
  'js/screens-world.js',
  'js/games-hub.js',
  'js/games-learn.js',
  'js/games-studio.js',
  'js/paint-engine.js',
  'js/paint-pages.js',
  'js/paint-store.js',
  'js/paint-kit.js',
  'js/paint.js',
  'js/love.js',
  'js/park.js',
  'js/fun.js',
  'js/boot.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-512-maskable.png',
];

self.addEventListener('install', event => {
  self.skipWaiting();
  // 'reload' skips the HTTP cache, so a new version never precaches stale files
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  // The origin is shared by every project page of this GitHub account, so only delete this game's caches.
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('cuddle-club-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(CACHE)
    .then(cache => cache.match(request, { ignoreSearch: true }))
    .then(hit => hit || fetch(request)));
});
