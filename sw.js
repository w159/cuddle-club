// Offline support: keeps the whole game on the device and answers from there first.
// BUMP THE VERSION ON EVERY RELEASE, or installed copies keep playing the old files. `npm test` checks the list below.
const CACHE = 'cuddle-club-v19';
// The recorded voices are bigger than the rest of the game together, so they have a cache of their own: they are fetched once the
// child is playing, and stay when the game gets a new version. Change this name only when a file changes that devices already have:
// it makes them fetch every file again. New recordings go in a file of their own, which is simply added.
const VOICES = 'cuddle-club-voices-4';
const PACKS = ['narrator', 'pet', 'names', 'daddy', 'pip', 'poppy', 'bruno', 'fern', 'coral', 'sandy', 'rusty', 'dot', 'frost', 'breeze', 'holiday', 'riddles', 'spinner', 'stories', 'send', 'drift'].map(p => `game/voice/${p}.bin`);
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'game/ai/bank.js',
  'game/ai/brain.js',
  'game/ai/guard.js',
  'game/ai/tales.js',
  'game/ai/where.js',
  'game/ambience.js',
  'game/app.js',
  'game/audio.js',
  'game/check.js',
  'game/data/alt.js',
  'game/data/before.js',
  'game/data/backup.js',
  'game/data/catalog.js',
  'game/data/hearts.js',
  'game/data/jobs.js',
  'game/data/letters.js',
  'game/data/lists.js',
  'game/data/mail.js',
  'game/data/mailbag.js',
  'game/data/media.js',
  'game/data/outbox.js',
  'game/data/planes.js',
  'game/data/riddles.js',
  'game/data/stories.js',
  'game/data/today.js',
  'game/data/weather.js',
  'game/data/words.js',
  'game/fonts/fredoka.woff2',
  'game/drift/acts.js',
  'game/drift/critters.js',
  'game/drift/drift.css',
  'game/drift/drift.js',
  'game/drift/gate.js',
  'game/drift/icons.js',
  'game/drift/layout.js',
  'game/drift/lines.js',
  'game/drift/sky.js',
  'game/drift/state.js',
  'game/drift/things.js',
  'game/drift/tunes.js',
  'game/drift/ui.js',
  'game/drift/world.js',
  'game/game.js',
  'game/gfx/core.js',
  'game/gfx/thumbs.js',
  'game/home/care.js',
  'game/home/decorate.js',
  'game/home/home.js',
  'game/home/room.js',
  'game/main.js',
  'game/opening.js',
  'game/paint/brushes.js',
  'game/paint/engine.js',
  'game/paint/pages.js',
  'game/paint/paint.js',
  'game/paint/store.js',
  'game/paint/words.js',
  'game/pet/anim.js',
  'game/pet/items.js',
  'game/pet/model.js',
  'game/play/act.js',
  'game/play/actor.js',
  'game/play/acts-more.js',
  'game/play/acts-move.js',
  'game/play/acts-think.js',
  'game/play/body.js',
  'game/play/camera.js',
  'game/play/chat.js',
  'game/play/friends.js',
  'game/play/fx.js',
  'game/play/garden.js',
  'game/play/input.js',
  'game/play/loose.js',
  'game/play/routes.js',
  'game/play/player.js',
  'game/play/stars.js',
  'game/play/toys.js',
  'game/save.js',
  'game/ui/backup.js',
  'game/ui/check.css',
  'game/ui/check.js',
  'game/ui/daily.js',
  'game/ui/fibre.png',
  'game/ui/fun.js',
  'game/ui/hud.css',
  'game/ui/hud.js',
  'game/ui/icons.js',
  'game/ui/kit.css',
  'game/ui/kit.js',
  'game/ui/letters.js',
  'game/ui/look.css',
  'game/ui/love.js',
  'game/ui/mailbox.css',
  'game/ui/paint.css',
  'game/ui/parent.js',
  'game/ui/planes.js',
  'game/ui/screens.js',
  'game/ui/send-words.js',
  'game/ui/send.js',
  'game/ui/skybox.js',
  'game/ui/studio.css',
  'game/ui/studio.js',
  'game/vendor/three.js',
  'game/voice.js',
  'game/voice/index.json',
  'game/world/buildings.js',
  'game/world/collide.js',
  'game/physics/laws.js',
  'game/physics/waves.js',
  'game/physics/wind.js',
  'game/physics/touch.js',
  'game/physics/engine.js',
  'game/world/decor.js',
  'game/world/glow.js',
  'game/world/layout.js',
  'game/world/litter.js',
  'game/world/life.js',
  'game/world/mapimg.js',
  'game/world/models.js',
  'game/world/props.js',
  'game/world/season.js',
  'game/world/sky.js',
  'game/world/strings.js',
  'game/world/terrain.js',
  'game/world/things.js',
  'game/world/water.js',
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
    const old = keys.filter(k => k.startsWith('cuddle-club-') && k !== CACHE && k !== VOICES), first = old.some(k => /^cuddle-club-v[1-5]$/.test(k)); await Promise.all(old.map(k => caches.delete(k))); await self.clients.claim();
    if (first) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {}); // not awaited: the page can only load once this step is over
  }));
});
// the page says 'voices' when the child is playing: whatever is missing is fetched then, one file at a time
self.addEventListener('message', event => {
  if (event.data !== 'voices') return;
  event.waitUntil(caches.open(VOICES).then(async cache => { for (const p of PACKS) if (!await cache.match(p)) await cache.add(new Request(p, { cache: 'no-cache' })).catch(() => {}); }));
});
self.addEventListener('fetch', event => {
  const { request } = event; if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // a voice that is heard before the rest are fetched is kept on its way through, so it is there without a network from the first minute
  if (request.url.endsWith('.bin')) { event.respondWith(caches.open(VOICES).then(cache => cache.match(request).then(hit => hit || fetch(request.url, { cache: 'no-cache' }).then(r => { if (r.status === 200) event.waitUntil(cache.put(request, r.clone()).catch(() => {})); return r; })))); return; }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request, { ignoreSearch: true }).then(hit => hit || (request.mode === 'navigate' ? cache.match('index.html') : null))).then(hit => hit || fetch(request)));
});
