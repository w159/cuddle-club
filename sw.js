// Offline support: keeps the whole game on the device and answers from there first.
// BUMP THE VERSION ON EVERY RELEASE, or installed copies keep playing the old files. `npm test` checks the list below.
const CACHE = 'cuddle-club-v6';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'game/app.js',
  'game/audio.js',
  'game/data/catalog.js',
  'game/data/lists.js',
  'game/data/media.js',
  'game/data/words.js',
  'game/fonts/fredoka.woff2',
  'game/game.js',
  'game/gfx/core.js',
  'game/gfx/thumbs.js',
  'game/home/care.js',
  'game/home/decorate.js',
  'game/home/home.js',
  'game/main.js',
  'game/paint/brushes.js',
  'game/paint/engine.js',
  'game/paint/pages.js',
  'game/paint/paint.js',
  'game/paint/store.js',
  'game/pet/anim.js',
  'game/pet/items.js',
  'game/pet/model.js',
  'game/play/act.js',
  'game/play/actor.js',
  'game/play/acts-move.js',
  'game/play/acts-think.js',
  'game/play/body.js',
  'game/play/camera.js',
  'game/play/friends.js',
  'game/play/fx.js',
  'game/play/garden.js',
  'game/play/input.js',
  'game/play/player.js',
  'game/play/stars.js',
  'game/play/toys.js',
  'game/save.js',
  'game/ui/hud.css',
  'game/ui/hud.js',
  'game/ui/icons.js',
  'game/ui/kit.css',
  'game/ui/kit.js',
  'game/ui/love.js',
  'game/ui/paint.css',
  'game/ui/parent.js',
  'game/ui/screens.js',
  'game/ui/studio.css',
  'game/ui/studio.js',
  'game/vendor/three.js',
  'game/world/buildings.js',
  'game/world/collide.js',
  'game/world/decor.js',
  'game/world/layout.js',
  'game/world/mapimg.js',
  'game/world/models.js',
  'game/world/props.js',
  'game/world/sky.js',
  'game/world/terrain.js',
  'game/world/things.js',
  'game/world/world.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512-maskable.png',
  'icons/icon-512.png',
];
self.addEventListener('install', event => {
  self.skipWaiting(); // 'reload' skips the browser's own cache, so a new version never keeps stale files
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('activate', event => {
  // Other projects of this account share the address, so only this game's caches are touched. The first game had no way to
  // pick up a new version by itself: when its cache is found, open windows are moved on to the new game.
  event.waitUntil(caches.keys().then(async keys => {
    const old = keys.filter(k => k.startsWith('cuddle-club-') && k !== CACHE), first = old.some(k => /^cuddle-club-v[1-5]$/.test(k)); await Promise.all(old.map(k => caches.delete(k))); await self.clients.claim();
    if (first) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {}); // not awaited: the page can only load once this step is over
  }));
});
self.addEventListener('fetch', event => {
  const { request } = event; if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request, { ignoreSearch: true }).then(hit => hit || (request.mode === 'navigate' ? cache.match('index.html') : null))).then(hit => hit || fetch(request)));
});
