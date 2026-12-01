window.PP = window.PP || {};

/* Paint Studio parts that need no game state: the palettes, the studio markup, the art-supply SVGs
   and how one brush segment is drawn (also used for the live brush previews in the options drawer). */
(function () {
  'use strict';

  const COLORS = [
    ['Red', '#f0445a'], ['Orange', '#ff8c2e'], ['Yellow', '#ffd62e'], ['Lime', '#9bd93a'], ['Green', '#35b86b'],
    ['Sky blue', '#5cc8f5'], ['Blue', '#3b6cf0'], ['Purple', '#9b5de5'], ['Pink', '#ff7eb6'], ['Light pink', '#ffc4de'],
    ['Peach', '#ffd2b0'], ['Tan', '#d9a06b'], ['Brown', '#8d5a3b'], ['Gray', '#9a94a6'], ['Black', '#2d2636'], ['White', '#ffffff']
  ];
  const SIZES = [['Tiny', 6, 60], ['Small', 14, 100], ['Medium', 28, 150], ['Big', 54, 230]]; // name, brush px, stamp px
  const BRUSHES = [['marker', '🖊️', 'Marker'], ['crayon', '🖍️', 'Crayon'], ['rainbow', '🌈', 'Rainbow'], ['glitter', '✨', 'Glitter'],
    ['spray', '💨', 'Spray paint'], ['neon', '💡', 'Neon'], ['watercolor', '💧', 'Watercolor']];
  const SHAPES = [['circle', '⚫', 'Circle'], ['square', '⬛', 'Square'], ['heart', '❤️', 'Heart'], ['star', '⭐', 'Star'], ['triangle', '🔺', 'Triangle']];
  const STAMPS = ['⭐', '💖', '🌸', '🌈', '🦋', '☀️', '🎈', '🍓', '🦄', '🐶', '🐱', '🌙', '🍦', '👑', '🎀', '🌻', '🐞', '☁️'];
  const TOOLS = [
    ['brush', '🖌️', 'Paint brush', 'Paint with your finger. Try the crayon, rainbow, neon and glitter brushes!'],
    ['fill', '🪣', 'Fill bucket', 'Fill bucket! Tap a space to fill it with color.'],
    ['shape', '🔷', 'Shapes', 'Shapes! Slide your finger to make a shape. Tap for a quick one.'],
    ['stamp', '⭐', 'Stamps', 'Stamps! Pick a stamp, then tap to stamp it.'],
    ['eraser', '🧽', 'Eraser', 'Eraser! Rub out what you do not want.']
  ];
  const LABEL = { brush: 'Brush', fill: 'Bucket', shape: 'Shapes', stamp: 'Stamps', eraser: 'Eraser' }; // short names printed under the rack supplies
  const WHITE = '#ffffff';
  const { crayonPattern } = PP.paintImg;
  const E = PP.paintEngine;
  const FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  const TAU = Math.PI * 2;

  const btn = (cls, attrs, label, inner) =>
    `<button type="button" class="p-btn ${cls}" ${attrs} aria-label="${label}" title="${label}">${inner}</button>`;

  /* ---------- art supplies: hand-drawn SVG, the colored part uses currentColor (= the picked color, via --cur) ---------- */
  const INK = '#5a3d6b';
  const svg = (box, body, cls = '') => `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
  const LINE = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
  const SUPPLY = {
    brush: svg('0 0 48 80',
      `<path d="M24 3c-3.5 0-5 2.4-5 5l1.4 33h7.2L28 8c0-2.600-1.500-5-4-5z" fill="#f4a95e" ${LINE}/>
       <path d="M22 8l.9 24" stroke="#fff" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/>
       <rect x="18" y="40" width="12" height="11" rx="2.5" fill="#d7deea" ${LINE}/>
       <path d="M21 41v9M27 41v9" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"/>
       <path d="M17.500 51h13c4.500 7 4 17-6.500 27-10.500-10-11-20-6.500-27z" fill="currentColor" ${LINE}/>
       <path d="M21 56c-1 6 0 10 2.500 14" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.500" stroke-linecap="round"/>`),
    eraser: svg('0 0 48 80',
      `<g transform="rotate(-16 24 44)">
         <rect x="10" y="18" width="28" height="52" rx="7" fill="#ff9fbd" ${LINE}/>
         <path d="M10 25a7 7 0 0 1 7-7h14a7 7 0 0 1 7 7v16H10z" fill="#6cc4f0" ${LINE}/>
         <path d="M15 26v11" stroke="#fff" stroke-opacity=".6" stroke-width="2.500" stroke-linecap="round"/>
         <path d="M15 50c3 2 5-2 9 0s6-2 9 0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>
       </g>`),
    fill: svg('0 0 48 80',
      `<path d="M9 36C9 9 39 9 39 36" fill="none" stroke="#8a93a6" stroke-width="3" stroke-linecap="round"/>
       <path d="M8 34h32l-4.500 38c-.4 3.500-3.500 6-7 6h-9c-3.500 0-6.600-2.500-7-6z" fill="#e1e8f4" ${LINE}/>
       <path d="M14 42l2.200 30" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>
       <ellipse cx="24" cy="34" rx="16" ry="6" fill="currentColor" ${LINE}/>
       <path d="M12 36c0 7 1 12 4 12s3-6 3-9M30 38c0 6 1 9 3 9 2.500 0 3.500-5 3-9" fill="currentColor" ${LINE}/>
       <ellipse cx="20" cy="33" rx="5" ry="1.600" fill="#fff" fill-opacity=".55"/>`),
    shape: svg('0 0 48 80',
      `<path d="M24 6l15 27H9z" fill="#ffd966" ${LINE}/>
       <rect x="8" y="36" width="32" height="38" rx="6" fill="currentColor" ${LINE}/>
       <circle cx="24" cy="55" r="9" fill="#fff" fill-opacity=".75"/>
       <path d="M14 42v12" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>
       <path d="M18 24l5-9" stroke="#fff" stroke-opacity=".7" stroke-width="2.500" stroke-linecap="round"/>`),
    stamp: svg('0 0 48 80',
      `<path d="M24 3c-6 0-8 4-8 9 0 4 2 6 3 9h10c1-3 3-5 3-9 0-5-2-9-8-9z" fill="#f4a95e" ${LINE}/>
       <path d="M20 8c-1.500 2-1.500 5-.5 7" stroke="#fff" stroke-opacity=".6" stroke-width="2.500" fill="none" stroke-linecap="round"/>
       <rect x="12" y="21" width="24" height="9" rx="3" fill="#8e7bf0" ${LINE}/>
       <rect x="9" y="30" width="30" height="15" rx="4" fill="#b9a8ff" ${LINE}/>
       <rect x="5" y="52" width="38" height="22" rx="6" fill="#fff" ${LINE}/>
       <rect x="9" y="56" width="30" height="14" rx="4" fill="currentColor"/>
       <path d="M24 58l2 4 4.500.6-3.300 3 .9 4.400L24 67.800l-4.100 2.200.9-4.400-3.300-3 4.500-.6z" fill="#fff" fill-opacity=".65"/>`),
    mirror: svg('0 0 48 80',
      `<rect x="20" y="52" width="8" height="24" rx="4" fill="#f2c14e" ${LINE}/>
       <ellipse cx="24" cy="30" rx="19" ry="23" fill="#f6cf62" ${LINE}/>
       <ellipse cx="24" cy="30" rx="14.500" ry="18" fill="#e8f7ff" ${LINE}/>
       <path d="M14 22c2-6 8-9 13-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
       <path d="M32 24L16 40M33 33L23 43" stroke="currentColor" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/>`)
  };

  /* The bucket drawer's picture: the paint can tipped over, pouring the picked color (currentColor) into a puddle. */
  const POUR = svg('0 0 112 84',
    `<g transform="translate(44 2) rotate(-40 24 40)">
       <path d="M9 36C9 9 39 9 39 36" fill="none" stroke="#8a93a6" stroke-width="3" stroke-linecap="round"/>
       <path d="M8 34h32l-4.500 38c-.4 3.500-3.500 6-7 6h-9c-3.500 0-6.600-2.500-7-6z" fill="#e1e8f4" ${LINE}/>
       <path d="M14 42l2.200 30" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>
       <ellipse cx="24" cy="34" rx="16" ry="6" fill="currentColor" ${LINE}/>
     </g>
     <path d="M47 47C43 57 45 66 46 76h12c1-10 3-19-1-28z" fill="currentColor" ${LINE}/>
     <ellipse cx="52" cy="77" rx="30" ry="6" fill="currentColor" ${LINE}/>
     <path d="M40 73c4-1.500 8-1.500 12 0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.500" stroke-linecap="round"/>`, 'p-pourico');

  const ICON = {
    undo: svg('0 0 32 32', '<path d="M12 6L5 13l7 7M5 13h12a8 8 0 0 1 0 16h-4" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
    redo: svg('0 0 32 32', '<g transform="matrix(-1 0 0 1 32 0)"><path d="M12 6L5 13l7 7M5 13h12a8 8 0 0 1 0 16h-4" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>'),
    gallery: svg('0 0 32 32', '<rect x="4" y="5" width="24" height="22" rx="4" fill="none" stroke="#fff" stroke-width="3.500"/><circle cx="12" cy="13" r="2.600" fill="#fff"/><path d="M6 24l8-7 5 5 3-3 6 6" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>'),
    pages: svg('0 0 32 32', '<path d="M16 8c-3.500-3-8-3-11-2v19c3-1 7.500-1 11 2 3.500-3 8-3 11-2V6c-3-1-7.500-1-11 2zM16 8v19" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>'),
    add: svg('0 0 32 32', '<path d="M9 4h10l6 6v18H9z" fill="none" stroke="#fff" stroke-width="3.500" stroke-linejoin="round"/><path d="M16 14v9M11.500 18.500h9" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>'),
    drop: svg('0 0 32 32', `<path d="M21 4l7 7-4 4-7-7zM16 10l8 8-12 12H4v-8z" fill="#fff" ${LINE}/><path d="M8 24l6-6" stroke="${INK}" stroke-width="2.500" stroke-linecap="round"/>`),
    frame: svg('0 0 32 32', '<rect x="3" y="3" width="26" height="26" rx="4" fill="#fff6d8" stroke="#a9690f" stroke-width="3"/><rect x="8" y="8" width="16" height="16" rx="1.500" fill="#bfe8ff"/><circle cx="13" cy="13" r="2.200" fill="#ffd95a"/><path d="M8 24l6-6 4 4 3-3 3 5z" fill="#4cc37f"/>', 'p-saveico'),
    hollow: svg('0 0 32 32', '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="5"/>', 'p-shapeico p-hollowico')
  };

  /* An SVG polygon of a shape in the current color (the points come from the same engine the page uses). */
  const shapeIcon = id => {
    const pts = E.shapePath(id, 4, 4, 36, 36).map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    return svg('0 0 40 40', `<polygon points="${pts}" stroke-linejoin="round"/>`, 'p-shapeico p-shapepoly');
  };

  /* Irregular blob outlines, one per swatch so the paint blobs do not look stamped from one mold. */
  const BLOBS = ['58% 42% 52% 48% / 46% 56% 44% 54%', '46% 54% 40% 60% / 58% 44% 56% 42%', '54% 46% 58% 42% / 42% 52% 48% 58%',
    '42% 58% 46% 54% / 54% 42% 58% 46%', '60% 40% 50% 50% / 50% 60% 40% 50%', '50% 50% 42% 58% / 44% 48% 52% 56%'];

  /* The studio markup for a canvas of side px. */
  const markup = SIDE => {
    const lab = t => `<span class="p-lab">${t}</span>`; // the name stays visible under each supply
    const tools = TOOLS.map(t => btn('p-tool', `data-tool="${t[0]}"`, t[2], SUPPLY[t[0]] + lab(LABEL[t[0]]))).join('');
    const swatches = COLORS.map((c, i) => btn('p-color', `data-color="${c[1]}" style="--c:${c[1]};--br:${BLOBS[i % BLOBS.length]}"`, c[0], '')).join('');
    return `<div class="p-studio">
    <div class="p-top">
      ${btn('p-undo p-candy1', 'disabled', 'Undo', ICON.undo)}${btn('p-redo p-candy1', 'disabled', 'Redo', ICON.redo)}
      ${btn('p-gallery p-candy2', '', 'My paintings', ICON.gallery)}${btn('p-pages p-candy3', '', 'Coloring pages', ICON.pages)}${btn('p-new p-candy4', '', 'New page', ICON.add)}
      <span class="p-helper" aria-hidden="true"></span>
      <button type="button" class="p-save">${ICON.frame}<span>Hang it up</span></button>
    </div>
    <div class="p-tools" role="toolbar" aria-label="Tools">${tools}${btn('p-mirror', 'aria-pressed="false"', 'Mirror painting', SUPPLY.mirror + lab('Mirror'))}</div>
    <div class="p-stage"><div class="p-board"><div class="p-box">
      <canvas class="p-canvas" width="${SIDE}" height="${SIDE}" aria-label="Your painting"></canvas>
      <canvas class="p-overlay" width="${SIDE}" height="${SIDE}" aria-hidden="true"></canvas>
      <div class="p-fx" aria-hidden="true"></div>
    </div></div></div>
    <div class="p-tray" role="toolbar" aria-label="Tool choices" data-scroll-ok></div>
    <div class="p-colors" role="toolbar" aria-label="Colors"><span class="p-hole" aria-hidden="true"></span>${swatches}
      ${btn('p-color p-custom', `data-custom="1" style="--c:#ffffff;--br:${BLOBS[3]}"`, 'Make my own color', '<b class="p-plus" aria-hidden="true">+</b>')}
      ${btn('p-picker', '', 'Pick a color from the painting', ICON.drop)}
      <input type="color" class="p-colorin" value="#ff7eb6" tabindex="-1" aria-hidden="true"></div>
  </div>`;
  };

  /* ---------- brushes ---------- */
  /* These brushes curve through the midpoints of the points they are given; the rest draw straight pieces. */
  const SMOOTH = { marker: 1, crayon: 1, eraser: 1, neon: 1, watercolor: 1 };

  /* Add point p to stroke s. Returns [from, to, ctrl] for segment(), where ctrl is null for a straight piece. */
  function step(s, p) {
    const last = s.last;
    s.last = p;
    if (!SMOOTH[s.kind]) return [last, p, null];
    const mid = [(last[0] + p[0]) / 2, (last[1] + p[1]) / 2], from = s.mid || last;
    s.mid = mid;
    return [from, mid, last];
  }
  /* The last stretch of a curved stroke, from its final midpoint to where the finger lifted (or null). */
  function tail(s) {
    if (!SMOOTH[s.kind] || !s.mid || (s.mid[0] === s.last[0] && s.mid[1] === s.last[1])) return null;
    const out = [s.mid, s.last, null];
    s.mid = s.last;
    return out;
  }

  /* A soft round dab: watercolor builds up from many of these where the strokes overlap. */
  function dab(g, x, y, r, rgb) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},.075)`);
    gr.addColorStop(0.6, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},.05)`);
    gr.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  const quadAt = (a, c, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];

  /* Draw one stroke segment from -> to with line width w on g (kind and color come from stroke s).
     ctrl, when given, bends the segment into a quadratic curve. side (0 or 1, the mirrored twin) keeps each side's first-tap dab apart. */
  function segment(g, s, w, from, to, ctrl, side) {
    g.save();
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = w;
    const trace = () => {
      g.beginPath();
      g.moveTo(from[0], from[1]);
      if (ctrl) g.quadraticCurveTo(ctrl[0], ctrl[1], to[0] + 0.01, to[1]);
      else g.lineTo(to[0] + 0.01, to[1]); // the nudge makes a single tap leave a dot
    };
    if (s.kind === 'watercolor') {
      s.rgb = s.rgb || E.rgba(s.color);
      const len = Math.hypot(to[0] - from[0], to[1] - from[1]), gap = Math.max(2, w * 0.16);
      const n = Math.max(1, Math.ceil(len / gap));
      const sk = side ? 1 : 0;
      s.dabbed = s.dabbed || [false, false];
      for (let i = s.dabbed[sk] ? 1 : 0; i <= n; i++) {
        const q = ctrl ? quadAt(from, ctrl, to, i / n) : [from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n];
        dab(g, q[0], q[1], w * 0.7 * (0.9 + Math.random() * 0.2), s.rgb);
        if (!s.dabbed[sk] && len < 0.5) for (let k = 0; k < 3; k++) dab(g, q[0], q[1], w * 0.7 * (0.9 + Math.random() * 0.2), s.rgb); // a tap needs a few
      }
      s.dabbed[sk] = true;
      g.restore();
      return;
    }
    if (s.kind === 'neon') {
      if (!s.core) { // the bright core is the color mixed most of the way to white
        const c = E.rgba(s.color);
        s.core = `rgb(${c.slice(0, 3).map(v => Math.round(v + (255 - v) * 0.8)).join(',')})`;
      }
      g.strokeStyle = s.color; g.shadowColor = s.color; g.shadowBlur = Math.max(8, w * 1.1);
      trace(); g.stroke();
      g.shadowBlur = 0; g.shadowColor = 'transparent';
      g.lineWidth = Math.max(2, w * 0.4); g.strokeStyle = s.core;
      trace(); g.stroke();
      g.restore();
      return;
    }
    if (s.kind === 'eraser') g.strokeStyle = WHITE;
    else if (s.kind === 'crayon') g.strokeStyle = crayonPattern(g, s.color);
    else if (s.kind === 'rainbow') { s.hue = (s.hue + Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.6) % 360; g.strokeStyle = `hsl(${s.hue},90%,58%)`; }
    else g.strokeStyle = s.color;
    if (s.kind === 'spray') {
      g.fillStyle = s.color;
      const n = Math.ceil(w * 0.9);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * w;
        g.fillRect(to[0] + Math.cos(a) * d, to[1] + Math.sin(a) * d, 2, 2);
      }
    } else {
      trace();
      g.stroke();
    }
    if (s.kind === 'glitter' && Math.random() < 0.7) {
      const a = Math.random() * TAU, d = w * (0.3 + Math.random() * 0.6), k = 3 + Math.random() * 5;
      const x = to[0] + Math.cos(a) * d, y = to[1] + Math.sin(a) * d;
      g.fillStyle = PP.pick(['#ffffff', '#fff4a8', '#ffd1f0']);
      g.beginPath();
      g.moveTo(x, y - k); g.lineTo(x + k / 3, y - k / 3); g.lineTo(x + k, y); g.lineTo(x + k / 3, y + k / 3);
      g.lineTo(x, y + k); g.lineTo(x - k / 3, y + k / 3); g.lineTo(x - k, y); g.lineTo(x - k / 3, y - k / 3);
      g.fill();
    }
    g.restore();
  }

  /* How far past its line width a brush can touch pixels (neon glow, watercolor spread). */
  const reach = kind => kind === 'neon' ? 2.4 : kind === 'watercolor' ? 1.6 : 1;

  /* A small wavy stroke of a brush in the given color: the live preview inside the options drawer. */
  function preview(canvas, kind, color) {
    const g = canvas.getContext && canvas.getContext('2d');
    if (!g) return;
    const W = canvas.width, H = canvas.height;
    g.clearRect(0, 0, W, H);
    const w = kind === 'spray' ? 22 : kind === 'watercolor' ? 26 : kind === 'glitter' ? 16 : 13;
    const gap = kind === 'spray' ? 2 : 3;
    const s = { kind, color, hue: 0 };
    s.last = [12, H / 2];
    for (let x = 12; x <= W - 12; x += gap) {
      const p = [x, H / 2 + Math.sin((x - 12) / (W - 24) * TAU) * H * 0.2];
      if (kind === 'rainbow') s.hue = (s.hue + 7) % 360;
      const [a, b, c] = step(s, p);
      segment(g, s, w, a, b, c);
    }
    const t = tail(s);
    if (t) segment(g, s, w, t[0], t[1], t[2]);
  }

  PP.paintKit = { COLORS, SIZES, BRUSHES, SHAPES, STAMPS, TOOLS, FONT, btn, markup, segment, step, tail, reach, preview, shapeIcon, hollowIcon: ICON.hollow, pourIcon: POUR, BLOBS };
})();

// END paint-kit.js
