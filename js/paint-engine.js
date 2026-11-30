window.PP = window.PP || {};

/* Paint Studio engine: pure pixel helpers with no DOM, so test.js can run them in node.
   An "image" is anything shaped like ImageData: { width, height, data: Uint8ClampedArray (RGBA) }. */
(function () {
  'use strict';

  const E = PP.paintEngine = {};

  /* '#rrggbb' or '#rgb' -> [r, g, b, 255] */
  E.rgba = hex => {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return Number.isFinite(n) && h.length === 6 ? [n >> 16 & 255, n >> 8 & 255, n & 255, 255] : [0, 0, 0, 255];
  };
  E.hex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');

  E.colorAt = (img, x, y) => {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return null;
    const i = (y * img.width + x) * 4, d = img.data;
    return [d[i], d[i + 1], d[i + 2], d[i + 3]];
  };

  /* Flood fill from (x, y) with color rgba. Pixels count as the same area when their color is within
     tol of the tapped pixel (sum of channel differences, so JPEG noise and soft edges still fill).
     Then the fill grows one pixel into the anti-aliased rim around it, so no white halo is left
     between the fill and a line. Returns the changed box { x, y, w, h } or null when nothing changed. */
  E.fill = (img, x, y, rgba, tol = 96) => {
    const W = img.width, H = img.height, d = img.data;
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return null;
    const s = (y * W + x) * 4;
    const sr = d[s], sg = d[s + 1], sb = d[s + 2], sa = d[s + 3];
    const [fr, fg, fb, fa] = rgba;
    if (Math.abs(sr - fr) + Math.abs(sg - fg) + Math.abs(sb - fb) + Math.abs(sa - fa) <= 4) return null;
    const near = (i, t) => Math.abs(d[i] - sr) + Math.abs(d[i + 1] - sg) + Math.abs(d[i + 2] - sb) + Math.abs(d[i + 3] - sa) <= t;
    const mask = new Uint8Array(W * H); // 1 = filled
    const stack = new Int32Array(W * H + 1);
    let top = 0, minX = x, maxX = x, minY = y, maxY = y;
    stack[top++] = y * W + x;
    // scanline fill: walk left and right along a row, then queue the rows above and below
    while (top) {
      const p = stack[--top], py = (p / W) | 0;
      let lx = p - py * W;
      if (mask[p]) continue;
      const row = py * W;
      while (lx > 0 && !mask[row + lx - 1] && near((row + lx - 1) * 4, tol)) lx--;
      let up = false, down = false, px = lx;
      for (; px < W && !mask[row + px] && near((row + px) * 4, tol); px++) {
        mask[row + px] = 1;
        if (py > 0) {
          const q = row - W + px, ok = !mask[q] && near(q * 4, tol);
          if (ok && !up) { stack[top++] = q; up = true; } else if (!ok) up = false;
        }
        if (py < H - 1) {
          const q = row + W + px, ok = !mask[q] && near(q * 4, tol);
          if (ok && !down) { stack[top++] = q; down = true; } else if (!ok) down = false;
        }
      }
      if (lx < minX) minX = lx;
      if (px - 1 > maxX) maxX = px - 1;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    // paint the area, plus a one pixel rim of in-between (anti-aliased) pixels
    const rim = tol * 2.5;
    for (let yy = minY; yy <= maxY; yy++) {
      for (let xx = minX; xx <= maxX; xx++) {
        const p = yy * W + xx;
        if (mask[p] !== 1) continue;
        const i = p * 4;
        d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = fa;
        for (const q of [p - 1, p + 1, p - W, p + W]) {
          const qx = q % W;
          if (q < 0 || q >= W * H || Math.abs(qx - xx) > 1 || mask[q]) continue;
          if (near(q * 4, rim)) { mask[q] = 2; }
        }
      }
    }
    for (let yy = Math.max(0, minY - 1); yy <= Math.min(H - 1, maxY + 1); yy++) {
      for (let xx = Math.max(0, minX - 1); xx <= Math.min(W - 1, maxX + 1); xx++) {
        const p = yy * W + xx;
        if (mask[p] !== 2) continue;
        const i = p * 4;
        // blend half way, so the dark line it borders keeps its shape
        d[i] = (d[i] + fr) >> 1; d[i + 1] = (d[i + 1] + fg) >> 1; d[i + 2] = (d[i + 2] + fb) >> 1; d[i + 3] = 255;
      }
    }
    const bx = Math.max(0, minX - 1), by = Math.max(0, minY - 1);
    return { x: bx, y: by, w: Math.min(W - 1, maxX + 1) - bx + 1, h: Math.min(H - 1, maxY + 1) - by + 1 };
  };

  /* Copy a box out of an image into a new plain image. */
  E.crop = (img, box) => {
    const out = new Uint8ClampedArray(box.w * box.h * 4);
    for (let r = 0; r < box.h; r++) {
      const from = ((box.y + r) * img.width + box.x) * 4;
      out.set(img.data.subarray(from, from + box.w * 4), r * box.w * 4);
    }
    return { width: box.w, height: box.h, data: out };
  };
  /* Write a cropped image back at box.x, box.y. */
  E.paste = (img, part, box) => {
    for (let r = 0; r < box.h; r++) img.data.set(part.data.subarray(r * box.w * 4, (r + 1) * box.w * 4), ((box.y + r) * img.width + box.x) * 4);
  };
  /* Clamp a box to the image; null when it is empty. */
  E.clip = (box, W, H) => {
    const x = Math.max(0, Math.floor(box.x)), y = Math.max(0, Math.floor(box.y));
    const x2 = Math.min(W, Math.ceil(box.x + box.w)), y2 = Math.min(H, Math.ceil(box.y + box.h));
    return x2 > x && y2 > y ? { x, y, w: x2 - x, h: y2 - y } : null;
  };
  E.union = (a, b) => {
    if (!a) return b;
    if (!b) return a;
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  };

  /* Undo history that keeps only the changed box of each step (before and after pixels),
     so 40 steps fit in a tablet's memory. */
  E.history = (maxSteps = 40, maxBytes = 120e6) => {
    const done = [], undone = [];
    const size = s => s.before.data.length * 2;
    const total = () => done.reduce((n, s) => n + size(s), 0) + undone.reduce((n, s) => n + size(s), 0);
    return {
      push(step) {
        done.push(step);
        undone.length = 0;
        while (done.length > maxSteps || (done.length > 1 && total() > maxBytes)) done.shift();
      },
      undo() { const s = done.pop(); if (s) undone.push(s); return s || null; },
      redo() { const s = undone.pop(); if (s) done.push(s); return s || null; },
      canUndo: () => done.length > 0,
      canRedo: () => undone.length > 0,
      clear() { done.length = 0; undone.length = 0; },
      get length() { return done.length; }
    };
  };

  /* FNV-1a hash of a string, as 8 hex digits. Names a painting's full-size copy by its fridge picture. */
  E.hash = str => {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  };

  /* Points of a shape that fills the box from (x0, y0) to (x1, y1). Kinds: circle square heart star triangle. */
  E.shapePath = (kind, x0, y0, x1, y1) => {
    const x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
    const cx = x + w / 2, cy = y + h / 2, pts = [];
    if (kind === 'square') return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    if (kind === 'triangle') return [[cx, y], [x + w, y + h], [x, y + h]];
    if (kind === 'star') {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.42 : 1;
        pts.push([cx + Math.cos(a) * w / 2 * r, cy + 0.06 * h + Math.sin(a) * h / 2 * r]);
      }
      return pts;
    }
    const n = 72;
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2;
      if (kind === 'heart') {
        // classic heart curve, scaled into the box
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push([cx + hx / 34 * w, y + (hy + 12) / 29 * h]);
      } else {
        pts.push([cx + Math.cos(t) * w / 2, cy + Math.sin(t) * h / 2]);
      }
    }
    return pts;
  };

  /* A coloring-book version of a pet SVG: light fills turn white, outlines and dark details turn dark. */
  E.lineArt = svg => {
    const lum = c => { const [r, g, b] = E.rgba(c); return 0.299 * r + 0.587 * g + 0.114 * b; };
    return svg
      .replace(/<ellipse[^>]*opacity="\.12"[^>]*\/>/g, '') // ground shadow
      .replace(/\sopacity="[^"]*"/g, '')
      .replace(/fill="(#[0-9a-fA-F]{3,6})"/g, (m, c) => 'fill="' + (lum(c) > 100 ? '#ffffff' : '#2d2636') + '"')
      // thick fur-colored strokes (tails) stay white inside their dark outline
      .replace(/stroke="(#[0-9a-fA-F]{3,6})"/g, (m, c) => 'stroke="' + (lum(c) > 200 ? '#ffffff' : '#2d2636') + '"');
  };
})();

// END paint-engine.js
