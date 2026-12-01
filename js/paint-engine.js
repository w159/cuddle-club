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

  /* Flood fill from (x, y) with color rgba, the way a kid expects the Paint bucket to work.
       tol  how far (sum of the 4 channel differences) a pixel may be from the tapped pixel and still be "the same area";
            64 absorbs PNG/JPEG noise and paint dither, yet pale paint on white still counts as a wall.
       gap  the widest hole (canvas pixels) in a line that still holds paint back. Crayon grain, a skipped pixel
            between two quick marker dabs and a 2 CSS px slit stay closed; anything wider pours through like an open
            door. A tap right beside a line (inside the closing zone) turns closing off for that tap.
     Pixels that differ from the tapped color are walls and are never painted. Soft edge pixels (anti-aliasing, glow)
     that touch the area are re-mixed instead: their share of the old color becomes the new color and their share of
     the line stays, so no halo of the old color remains and the line keeps its shape. That also makes a refill exact:
     blue over a red-filled area replaces the red up to the line, rim included.
     Returns the changed box { x, y, w, h }, or null when nothing changed. */
  const RIM = 40; // how many pixels deep a soft edge may run (a big neon glow) before the line itself starts
  E.fill = (img, x, y, rgba, tol = 64, gap = 2) => {
    const W = img.width, H = img.height, d = img.data, N = W * H;
    x = Math.floor(x); y = Math.floor(y);
    if (!(x >= 0 && y >= 0 && x < W && y < H)) return null;
    const s = (y * W + x) * 4;
    const sc = [d[s], d[s + 1], d[s + 2], d[s + 3]];
    const [fr, fg, fb, fa] = rgba;
    if (Math.abs(sc[0] - fr) + Math.abs(sc[1] - fg) + Math.abs(sc[2] - fb) + Math.abs(sc[3] - fa) <= 4) return null;
    const away = i => Math.abs(d[i] - sc[0]) + Math.abs(d[i + 1] - sc[1]) + Math.abs(d[i + 2] - sc[2]) + Math.abs(d[i + 3] - sc[3]);
    const wall = new Uint8Array(N); // 1 = differs from the tapped color
    for (let p = 0; p < N; p++) if (away(p * 4) > tol) wall[p] = 1;
    // close small holes: grow the walls by r, flood between the grown walls, then take the r pixels back
    const grow = src => {
      const h = new Uint8Array(N), o = new Uint8Array(N);
      for (let yy = 0; yy < H; yy++) for (let xx = 0, row = yy * W; xx < W; xx++) h[row + xx] = src[row + xx] | (xx > 0 && src[row + xx - 1]) | (xx < W - 1 && src[row + xx + 1]);
      for (let yy = 0; yy < H; yy++) for (let xx = 0, row = yy * W; xx < W; xx++) o[row + xx] = h[row + xx] | (yy > 0 && h[row + xx - W]) | (yy < H - 1 && h[row + xx + W]);
      return o;
    };
    let r = Math.max(0, Math.ceil(gap / 2)), block = wall;
    for (let k = 0; k < r; k++) block = grow(block);
    if (r && block[y * W + x]) { r = 0; block = wall; }
    const mask = new Uint8Array(N); // 1 = painted area, 2 = soft edge
    const stack = new Int32Array(N + 1);
    let top = 0, minX = x, maxX = x, minY = y, maxY = y;
    stack[top++] = y * W + x;
    // scanline fill: walk left and right along a row, then queue the rows above and below
    while (top) {
      const p = stack[--top], py = (p / W) | 0, row = py * W;
      if (mask[p] || block[p]) continue;
      let lx = p - row;
      while (lx > 0 && !mask[row + lx - 1] && !block[row + lx - 1]) lx--;
      let up = false, down = false, px = lx;
      for (; px < W && !mask[row + px] && !block[row + px]; px++) {
        mask[row + px] = 1;
        if (py > 0) {
          const q = row - W + px, ok = !mask[q] && !block[q];
          if (ok && !up) { stack[top++] = q; up = true; } else if (!ok) up = false;
        }
        if (py < H - 1) {
          const q = row + W + px, ok = !mask[q] && !block[q];
          if (ok && !down) { stack[top++] = q; down = true; } else if (!ok) down = false;
        }
      }
      if (lx < minX) minX = lx;
      if (px - 1 > maxX) maxX = px - 1;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    // take back the pixels the closing zone held off: real (non-wall) pixels next to the area, one ring per step.
    // A diagonal step is only allowed when it does not squeeze between two wall pixels, so no wall is ever crossed.
    for (let k = 0; k < r; k++) {
      const add = [];
      for (let yy = Math.max(0, minY - 1); yy <= Math.min(H - 1, maxY + 1); yy++) for (let xx = Math.max(0, minX - 1); xx <= Math.min(W - 1, maxX + 1); xx++) {
        const p = yy * W + xx;
        if (mask[p] || wall[p]) continue;
        let join = false;
        for (let oy = -1; oy <= 1 && !join; oy++) for (let ox = -1; ox <= 1 && !join; ox++) {
          const nx = xx + ox, ny = yy + oy;
          if ((!ox && !oy) || nx < 0 || ny < 0 || nx >= W || ny >= H || !mask[ny * W + nx]) continue;
          join = !ox || !oy || !(wall[yy * W + nx] && wall[ny * W + xx]);
        }
        if (join) add.push(p);
      }
      add.forEach(p => { mask[p] = 1; });
      minX = Math.max(0, minX - 1); maxX = Math.min(W - 1, maxX + 1); minY = Math.max(0, minY - 1); maxY = Math.min(H - 1, maxY + 1);
    }
    // soft edge: walk outwards from the area through wall pixels that are only partly line. Every new color is
    // worked out from the original pixels and written at the end.
    const rim = []; // [byte index, r, g, b, a]
    // the share of pixel q that is the old color, or -1 when no line is near it. A mix of old color and line sits on
    // a straight line in color space, so the line color is the wall pixel within 2 pixels that reaches furthest
    // along q's own direction away from the tapped color.
    const keepAt = q => {
      const qx = q % W, qy = (q / W) | 0, i = q * 4;
      const pv = [d[i] - sc[0], d[i + 1] - sc[1], d[i + 2] - sc[2], d[i + 3] - sc[3]];
      const pp = pv[0] * pv[0] + pv[1] * pv[1] + pv[2] * pv[2] + pv[3] * pv[3];
      let best = 0;
      for (let yy = Math.max(0, qy - 2); yy <= Math.min(H - 1, qy + 2); yy++) for (let xx = Math.max(0, qx - 2); xx <= Math.min(W - 1, qx + 2); xx++) {
        if (!wall[yy * W + xx]) continue;
        const j = (yy * W + xx) * 4;
        const dj = (d[j] - sc[0]) * pv[0] + (d[j + 1] - sc[1]) * pv[1] + (d[j + 2] - sc[2]) * pv[2] + (d[j + 3] - sc[3]) * pv[3];
        if (dj > best) best = dj;
      }
      return best > 0 ? 1 - Math.min(1, pp / best) : -1;
    };
    const mixed = (q, keep) => {
      const i = q * 4;
      rim.push([i, d[i] + keep * (fr - sc[0]), d[i + 1] + keep * (fg - sc[1]), d[i + 2] + keep * (fb - sc[2]), d[i + 3] + keep * (fa - sc[3])]);
    };
    let front = [];
    for (let yy = minY; yy <= maxY; yy++) for (let xx = minX; xx <= maxX; xx++) {
      const p = yy * W + xx;
      if (mask[p] === 1 && ((xx > 0 && !mask[p - 1]) || (xx < W - 1 && !mask[p + 1]) || (yy > 0 && !mask[p - W]) || (yy < H - 1 && !mask[p + W]))) {
        front.push(p);
        // an area pixel that is a little off the tapped color (up to tol) may be a faint edge: keep its share of line
        if (away(p * 4) > 6) { const keep = keepAt(p); if (keep >= 0 && keep < 0.97) mixed(p, keep); }
      }
    }
    for (let depth = 0; depth < RIM && front.length; depth++) {
      const next = [];
      for (const p of front) {
        const px = p % W, py = (p / W) | 0;
        for (const q of [px > 0 ? p - 1 : -1, px < W - 1 ? p + 1 : -1, py > 0 ? p - W : -1, py < H - 1 ? p + W : -1]) {
          if (q < 0 || mask[q] || !wall[q]) continue;
          mask[q] = 2;
          const keep = keepAt(q); // how much of this pixel is the old color; the rest is line
          if (keep <= 0.03) continue; // the line itself: stays, and stops the walk here
          mixed(q, keep);
          next.push(q);
        }
      }
      front = next;
    }
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    const touch = (px, py) => { if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; };
    for (let yy = minY; yy <= maxY; yy++) for (let xx = minX; xx <= maxX; xx++) {
      const p = yy * W + xx;
      if (mask[p] !== 1) continue;
      const i = p * 4;
      d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = fa;
      touch(xx, yy);
    }
    for (const [i, rr, gg, bb, aa] of rim) {
      d[i] = Math.round(rr); d[i + 1] = Math.round(gg); d[i + 2] = Math.round(bb); d[i + 3] = Math.round(aa);
      touch((i / 4) % W, (i / 4 / W) | 0);
    }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  };

  /* A pointer position (clientX/clientY: CSS pixels on mouse, pen and touch alike, whatever the devicePixelRatio)
     to canvas pixels, from the canvas' on-screen rect. The canvas has a fixed backing size, so only the rect sets
     the scale. Clamped inside the canvas so a tap on the very last edge still lands on a pixel. */
  E.toCanvas = (clientX, clientY, rect, side) => {
    if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
    const clamp = v => Math.min(side - 1e-3, Math.max(0, v));
    return [clamp((clientX - rect.left) * side / rect.width), clamp((clientY - rect.top) * side / rect.height)];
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
