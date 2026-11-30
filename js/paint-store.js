window.PP = window.PP || {};

/* Paint Studio storage and image helpers: IndexedDB for full-size paintings and the draft (fails soft),
   PNG and SVG conversion, the pet stamp and the crayon texture. No game state in here. */
(function () {
  'use strict';

  /* ---------- device storage: full-size paintings and the unfinished one (IndexedDB, fails soft) ---------- */
  let dbOpen = null;
  function database() {
    if (dbOpen) return dbOpen;
    dbOpen = new Promise(resolve => {
      if (!window.indexedDB) return resolve(null);
      const timer = setTimeout(() => resolve(null), 4000); // iPad Safari can hang on open
      try {
        const req = window.indexedDB.open('cuddle-club-paint', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onsuccess = () => { clearTimeout(timer); req.result.onclose = () => { dbOpen = null; }; resolve(req.result); };
        req.onerror = () => { clearTimeout(timer); resolve(null); };
      } catch (e) { clearTimeout(timer); resolve(null); }
    }).then(db => { if (!db) dbOpen = null; return db; });
    return dbOpen;
  }
  const kv = (mode, op) => database().then(db => !db ? null : new Promise(resolve => {
    try {
      const tx = db.transaction('kv', mode), req = op(tx.objectStore('kv'));
      tx.oncomplete = () => resolve(req.result === undefined ? null : req.result);
      tx.onerror = tx.onabort = () => resolve(null);
    } catch (e) { dbOpen = null; resolve(null); }
  }));
  const kvGet = key => kv('readonly', s => s.get(key));
  const kvPut = (key, val) => kv('readwrite', s => s.put(val, key));
  const kvDel = key => kv('readwrite', s => s.delete(key));
  const kvKeys = () => kv('readonly', s => s.getAllKeys()).then(k => k || []);
  PP.paintStore = { get: kvGet, put: kvPut, del: kvDel, keys: kvKeys }; // for tests and the parent corner

  const toPNG = canvas => new Promise(resolve => {
    try { canvas.toBlob(b => b ? b.arrayBuffer().then(resolve, () => resolve(null)) : resolve(null), 'image/png'); }
    catch (e) { resolve(null); }
  });
  const loadImage = src => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  const fromPNG = buf => {
    const url = URL.createObjectURL(new Blob([buf], { type: 'image/png' }));
    return loadImage(url).then(img => { URL.revokeObjectURL(url); return img; });
  };
  const svgURL = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

  /* Standalone SVG image of the pet for the pet stamp. */
  const petStampURL = pet => svgURL(PP.petSVG(Object.assign({}, pet, { name: 'pet' }), 'joy')
    .replace(/<svg\b[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="480" viewBox="0 -30 210 240">'));

  /* Crayon texture: the color with grainy holes, tiled across the page so strokes keep the same grain. */
  const crayons = {};
  function crayonPattern(g, color) {
    if (crayons[color]) return crayons[color];
    const t = document.createElement('canvas');
    t.width = t.height = 64;
    const c = t.getContext('2d');
    c.fillStyle = color;
    c.fillRect(0, 0, 64, 64);
    const px = c.getImageData(0, 0, 64, 64);
    for (let i = 3; i < px.data.length; i += 4) px.data[i] = Math.random() < 0.28 ? 0 : 150 + Math.random() * 105;
    c.putImageData(px, 0, 0);
    crayons[color] = g.createPattern(t, 'repeat');
    return crayons[color];
  }

  PP.paintImg = { toPNG, loadImage, fromPNG, svgURL, petStampURL, crayonPattern };
})();

// END paint-store.js
