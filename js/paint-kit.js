window.PP = window.PP || {};

/* Paint Studio parts that need no game state: the palettes, the studio markup and how one brush segment is drawn. */
(function () {
  'use strict';

  const COLORS = [
    ['Red', '#f0445a'], ['Orange', '#ff8c2e'], ['Yellow', '#ffd62e'], ['Lime', '#9bd93a'], ['Green', '#35b86b'],
    ['Sky blue', '#5cc8f5'], ['Blue', '#3b6cf0'], ['Purple', '#9b5de5'], ['Pink', '#ff7eb6'], ['Light pink', '#ffc4de'],
    ['Peach', '#ffd2b0'], ['Tan', '#d9a06b'], ['Brown', '#8d5a3b'], ['Gray', '#9a94a6'], ['Black', '#2d2636'], ['White', '#ffffff']
  ];
  const SIZES = [['Tiny', 6, 60], ['Small', 14, 100], ['Medium', 28, 150], ['Big', 54, 230]]; // name, brush px, stamp px
  const BRUSHES = [['marker', '🖊️', 'Marker'], ['crayon', '🖍️', 'Crayon'], ['rainbow', '🌈', 'Rainbow'], ['glitter', '✨', 'Glitter'], ['spray', '💨', 'Spray paint']];
  const SHAPES = [['circle', '⚫', 'Circle'], ['square', '⬛', 'Square'], ['heart', '❤️', 'Heart'], ['star', '⭐', 'Star'], ['triangle', '🔺', 'Triangle']];
  const STAMPS = ['⭐', '💖', '🌸', '🌈', '🦋', '☀️', '🎈', '🍓', '🦄', '🐶', '🐱', '🌙', '🍦', '👑', '🎀', '🌻', '🐞', '☁️'];
  const TOOLS = [
    ['brush', '🖌️', 'Paint brush', 'Paint with your finger. Try the crayon, rainbow and glitter brushes!'],
    ['fill', '🪣', 'Fill bucket', 'Fill bucket! Tap a space to fill it with color.'],
    ['shape', '🔷', 'Shapes', 'Shapes! Slide your finger to make a shape. Tap for a quick one.'],
    ['stamp', '⭐', 'Stamps', 'Stamps! Pick a stamp, then tap to stamp it.'],
    ['eraser', '🧽', 'Eraser', 'Eraser! Rub out what you do not want.']
  ];
  const WHITE = '#ffffff';
  const { crayonPattern } = PP.paintImg;
  const FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

  const btn = (cls, attrs, label, inner) =>
    `<button type="button" class="p-btn ${cls}" ${attrs} aria-label="${label}" title="${label}">${inner}</button>`;

  /* The studio markup for a canvas of side px. */
  const markup = SIDE => {
    return `<div class="p-studio">
    <div class="p-top">
      ${btn('p-undo', 'disabled', 'Undo', '↩️')}${btn('p-redo', 'disabled', 'Redo', '↪️')}
      ${btn('p-gallery', '', 'My paintings', '🖼️')}${btn('p-pages', '', 'Coloring pages', '📖')}${btn('p-new', '', 'New page', '📄')}
      <span class="p-helper" aria-hidden="true"></span>
      <button type="button" class="p-save">🧲 <span>Hang it up</span></button>
    </div>
    <div class="p-tools" role="toolbar" aria-label="Tools">${TOOLS.map(t => btn('p-tool', `data-tool="${t[0]}"`, t[2], t[1])).join('')}
      ${btn('p-mirror', 'aria-pressed="false"', 'Mirror painting', '🪞')}</div>
    <div class="p-stage"><div class="p-box">
      <canvas class="p-canvas" width="${SIDE}" height="${SIDE}" aria-label="Your painting"></canvas>
      <canvas class="p-overlay" width="${SIDE}" height="${SIDE}" aria-hidden="true"></canvas>
    </div></div>
    <div class="p-tray" role="toolbar" aria-label="Tool choices"></div>
    <div class="p-colors" role="toolbar" aria-label="Colors">${COLORS.map(c => btn('p-color', `data-color="${c[1]}" style="--c:${c[1]}"`, c[0], '')).join('')}
      ${btn('p-color p-custom', 'data-custom="1" style="--c:#ffffff"', 'Make my own color', '➕')}
      ${btn('p-picker', '', 'Pick a color from the painting', '💧')}
      <input type="color" class="p-colorin" value="#ff7eb6" tabindex="-1" aria-hidden="true"></div>
  </div>`;
  };

  /* Draw one stroke segment from -> to with line width w on g (kind and color come from stroke s). */
  function segment(g, s, w, from, to) {
    g.save();
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = w;
    if (s.kind === 'eraser') g.strokeStyle = WHITE;
    else if (s.kind === 'crayon') g.strokeStyle = crayonPattern(g, s.color);
    else if (s.kind === 'rainbow') { s.hue = (s.hue + Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.6) % 360; g.strokeStyle = `hsl(${s.hue},90%,58%)`; }
    else g.strokeStyle = s.color;
    if (s.kind === 'spray') {
      g.fillStyle = s.color;
      const n = Math.ceil(w * 0.9);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * w;
        g.fillRect(to[0] + Math.cos(a) * d, to[1] + Math.sin(a) * d, 2, 2);
      }
    } else {
      g.beginPath();
      g.moveTo(from[0], from[1]);
      g.lineTo(to[0] + 0.01, to[1]); // the nudge makes a single tap leave a dot
      g.stroke();
    }
    if (s.kind === 'glitter' && Math.random() < 0.7) {
      const a = Math.random() * Math.PI * 2, d = w * (0.3 + Math.random() * 0.6), k = 3 + Math.random() * 5;
      const x = to[0] + Math.cos(a) * d, y = to[1] + Math.sin(a) * d;
      g.fillStyle = PP.pick(['#ffffff', '#fff4a8', '#ffd1f0']);
      g.beginPath();
      g.moveTo(x, y - k); g.lineTo(x + k / 3, y - k / 3); g.lineTo(x + k, y); g.lineTo(x + k / 3, y + k / 3);
      g.lineTo(x, y + k); g.lineTo(x - k / 3, y + k / 3); g.lineTo(x - k, y); g.lineTo(x - k / 3, y - k / 3);
      g.fill();
    }
    g.restore();
  }

  PP.paintKit = { COLORS, SIZES, BRUSHES, SHAPES, STAMPS, TOOLS, FONT, btn, markup, segment };
})();

// END paint-kit.js
