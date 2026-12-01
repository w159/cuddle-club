window.PP = window.PP || {};
PP.SCREENS = PP.SCREENS || {};

(() => {
  const st = (id, emoji, name, hint, key, n) => ({ id, emoji, name, hint, key, n });
  (PP.STICKERS = PP.STICKERS || []).push(
    st('p-parkpal', '🛝', 'Park Pal', 'Play 5 times at the park', 'park', 5),
    st('p-swingstar', '🌟', 'Swing Star', 'Finish the swings 3 times', 'park:swings', 3),
    st('p-bubblechamp', '🎈', 'Bubble Chaser', 'Finish park bubbles 3 times', 'park:bubbles', 3),
    st('p-fairshare', '🍓', 'Fair Share', 'Share 3 park picnics', 'park:picnic', 3),
    st('p-seeker', '🔍', 'Super Seeker', 'Win hide and seek 3 times', 'park:hide', 3),
    st('p-danceparty', '💃', 'Dance Party', 'Finish 3 dance parties', 'park:dance', 3),
  );

  const MOVES = ['dance', 'jump', 'spin', 'wave', 'roll'];
  const GIGGLES = ['Hee hee!', 'Ha ha!', 'Tee hee!', 'Wheee!'];

  const node = (host, tag, cls, html) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (tag === 'button') n.type = 'button';
    if (html !== undefined) n.innerHTML = html;
    if (host) host.appendChild(n);
    return n;
  };
  const restart = (n, cls) => { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };

  /* ---------- touch feedback: squash-and-stretch + particles (local helpers) ---------- */
  const OL = '#4b3557';
  const canAnimate = el => !!(el && el.animate);
  // scale(1.12,.88) -> scale(.95,1.05) -> 1 on the thing that was tapped
  const squash = el => {
    if (!canAnimate(el)) return;
    el.animate([{ scale: '1 1' }, { scale: '1.12 .88', offset: .22 }, { scale: '.95 1.05', offset: .6 }, { scale: '1 1' }],
      { duration: 340, easing: 'ease-out' });
  };
  const SPARK = {
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21C5 15.500 2 11.500 2 8.200a5 5 0 0 1 10-1.200 5 5 0 0 1 10 1.200C22 11.500 19 15.500 12 21z" fill="#ff6fb5" stroke="#4b3557" stroke-width="1.600" stroke-linejoin="round"/><path d="M6 8a3 3 0 0 1 2.600-2" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.900 6.300 6.800.7-5.100 4.600 1.500 6.800L12 17l-6.100 3.400 1.500-6.800L2.300 9l6.800-.7z" fill="#ffd23f" stroke="#4b3557" stroke-width="1.600" stroke-linejoin="round"/><path d="M9 8.500l1.800-3" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24"><path d="M12 1c1 6 3 9 11 11-8 2-10 5-11 11-1-6-3-9-11-11 8-2 10-5 11-11z" fill="#fff6a8" stroke="#ffb703" stroke-width="1.600" stroke-linejoin="round"/></svg>',
    drop: '<svg viewBox="0 0 24 24"><path d="M12 2C8 9 5 12 5 16a7 7 0 0 0 14 0c0-4-3-7-7-14z" fill="#9fdcff" stroke="#4aa8e0" stroke-width="1.600" stroke-linejoin="round"/><path d="M9 15a3 3 0 0 0 2 3" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    leaf: '<svg viewBox="0 0 24 24"><path d="M3 21C3 9 10 3 21 3c0 11-6 18-18 18z" fill="#ff9f43" stroke="#4b3557" stroke-width="1.600" stroke-linejoin="round"/><path d="M3 21L15 9" stroke="#c9602a" stroke-width="1.600"/></svg>',
  };
  const KINDS = ['heart', 'star', 'sparkle'];
  // 5-8 small particles flying out of a point (x, y are px inside host)
  const sparks = (host, x, y, kinds = KINDS, n = PP.rand(5, 8)) => {
    if (!host) return;
    for (let i = 0; i < n; i++) {
      const s = node(host, 'span', 'p-spark', SPARK[kinds[i % kinds.length]]);
      s.setAttribute('aria-hidden', 'true');
      s.style.left = x + 'px'; s.style.top = y + 'px';
      const ang = (i / n) * Math.PI * 2 + Math.random() * .8, dist = PP.rand(38, 84);
      const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 22;
      if (canAnimate(s)) {
        const a = s.animate([
          { transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx.toFixed(0)}px), calc(-50% + ${dy.toFixed(0)}px)) scale(1)`, opacity: 1, offset: .6 },
          { transform: `translate(calc(-50% + ${(dx * 1.1).toFixed(0)}px), calc(-50% + ${(dy + 26).toFixed(0)}px)) scale(.6)`, opacity: 0 },
        ], { duration: PP.rand(560, 860), easing: 'cubic-bezier(.2,.8,.3,1)' });
        a.onfinish = () => s.remove();
      }
      setTimeout(() => s.remove(), 1000);
    }
  };

  /* ---------- little SVG drawing kit: outline + shade + highlight ---------- */
  const f1 = n => Math.round(n * 10) / 10;
  // A straight thick bar from (x1,y1) to (x2,y2): outline, light edge on the top/left, dark edge on the bottom/right.
  const bar = (x1, y1, x2, y2, w, fill, hi, sh) => {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    let nx = -dy / L, ny = dx / L;
    if (nx + ny > 0) { nx = -nx; ny = -ny; }
    const h = w / 2;
    const poly = (a, b) => `${f1(x1 + nx * a)},${f1(y1 + ny * a)} ${f1(x2 + nx * a)},${f1(y2 + ny * a)} ${f1(x2 + nx * b)},${f1(y2 + ny * b)} ${f1(x1 + nx * b)},${f1(y1 + ny * b)}`;
    return `<polygon class="o" points="${poly(-h, h)}" fill="${fill}"/><polygon points="${poly(h - w * .3, h - 1.500)}" fill="${hi}"/><polygon points="${poly(-h + 1.500, -h + w * .3)}" fill="${sh}"/>`;
  };
  const bez = (p, t) => {
    const u = 1 - t;
    return [u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6],
      u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]];
  };
  // A ribbon (band of width w, shifted off along the normal) following a cubic bezier.
  const ribbon = (p, w, off = 0, steps = 16) => {
    const a = [], b = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, [x, y] = bez(p, t), [x2, y2] = bez(p, Math.min(1, t + .02)), [x1, y1] = bez(p, Math.max(0, t - .02));
      const L = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
      a.push(`${f1(x + nx * (off + w / 2))},${f1(y + ny * (off + w / 2))}`);
      b.push(`${f1(x + nx * (off - w / 2))},${f1(y + ny * (off - w / 2))}`);
    }
    return a.concat(b.reverse()).join(' ');
  };
  // A round-ish blob made of circles [x, y, r]: outline, shade (bottom/right), base, highlight.
  const blobs = (cs, base, dark, light) =>
    `<g fill="${OL}" stroke="${OL}" stroke-width="6" stroke-linejoin="round">${cs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>` +
    `<g fill="${dark}">${cs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>` +
    `<g fill="${base}">${cs.map(([x, y, r]) => `<circle cx="${x - 2.500}" cy="${y - 3.500}" r="${r - 1.500}"/>`).join('')}</g>` +
    `<g fill="${light}" opacity=".85">${cs.map(([x, y, r]) => `<circle cx="${x - r * .38}" cy="${y - r * .42}" r="${r * .2}"/>`).join('')}</g>`;
  const svgBox = (vb, body, cls = '') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${body}</svg>`;

  /* ---------- the layered park landscape (built once, reused everywhere) ---------- */
  const tree = (cls, big) => svgBox('0 0 120 150',
    `<ellipse cx="60" cy="144" rx="38" ry="6" fill="#2f6b4a" opacity=".22"/>
     <g class="p-sway"><rect x="50" y="78" width="20" height="64" rx="6" fill="#a8703f"/><rect x="62" y="78" width="8" height="64" rx="4" fill="#8a5a32"/><rect x="52" y="80" width="5" height="58" rx="2.500" fill="#c9915a"/>
     <circle cx="38" cy="66" r="30" fill="#3f9e63"/><circle cx="84" cy="64" r="30" fill="#3f9e63"/><circle cx="60" cy="40" r="34" fill="#3f9e63"/><circle cx="60" cy="72" r="32" fill="#3f9e63"/>
     <circle cx="36" cy="62" r="28" fill="#58c97c"/><circle cx="80" cy="60" r="28" fill="#58c97c"/><circle cx="58" cy="36" r="32" fill="#58c97c"/><circle cx="58" cy="68" r="30" fill="#58c97c"/>
     <circle cx="44" cy="30" r="9" fill="#9be8b0" opacity=".8"/><circle cx="26" cy="54" r="7" fill="#9be8b0" opacity=".7"/>
     <circle cx="40" cy="50" r="5" fill="#ff8fa3"/><circle cx="78" cy="48" r="5" fill="#ff8fa3"/><circle cx="62" cy="82" r="5" fill="#ff8fa3"/></g>`, cls);
  const bushArt = (cls, dot) => svgBox('0 0 120 70',
    `<ellipse cx="60" cy="66" rx="52" ry="5" fill="#2f6b4a" opacity=".2"/>
     <g class="p-sway"><circle cx="30" cy="44" r="24" fill="#3f9e63"/><circle cx="90" cy="44" r="24" fill="#3f9e63"/><circle cx="60" cy="34" r="30" fill="#3f9e63"/>
     <circle cx="28" cy="40" r="22" fill="#62d083"/><circle cx="88" cy="40" r="22" fill="#62d083"/><circle cx="58" cy="30" r="28" fill="#62d083"/>
     <circle cx="46" cy="20" r="7" fill="#a6efbb" opacity=".8"/><circle cx="36" cy="50" r="4.500" fill="${dot}"/><circle cx="76" cy="44" r="4.500" fill="${dot}"/><circle cx="58" cy="52" r="4.500" fill="${dot}"/></g>`, cls);
  const cloud = cls => svgBox('0 0 120 60',
    `<path d="M22 52a16 16 0 0 1-1-31 22 22 0 0 1 40-6 18 18 0 0 1 30 12 14 14 0 0 1-2 25z" fill="#dcecfb"/>
     <path d="M20 48a14 14 0 0 1 0-27 21 21 0 0 1 38-6 17 17 0 0 1 29 11 12 12 0 0 1-1 22z" fill="#fff"/>
     <path d="M30 22a12 12 0 0 1 16-6" stroke="#f4faff" stroke-width="4" fill="none" stroke-linecap="round"/>`, cls);
  const sunArt = () => {
    const rays = Array.from({ length: 12 }, (_, i) => `<path d="M-6 -42L0 -58L6 -42Z" fill="#ffd45e" transform="rotate(${i * 30})"/>`).join('');
    return svgBox('-62 -62 124 124',
      `<g class="p-rays">${rays}</g><circle r="34" fill="#f4a823"/><circle r="31" fill="#ffd23f"/><path d="M-20 -14a26 26 0 0 1 22-16" stroke="#fff6a8" stroke-width="6" fill="none" stroke-linecap="round"/>
       <circle cx="-10" cy="-2" r="3.600" fill="#7a3d12"/><circle cx="10" cy="-2" r="3.600" fill="#7a3d12"/><path d="M-9 8a11 9 0 0 0 18 0" stroke="#7a3d12" stroke-width="3" fill="none" stroke-linecap="round"/>
       <circle cx="-17" cy="6" r="4.500" fill="#ff9aa2" opacity=".7"/><circle cx="17" cy="6" r="4.500" fill="#ff9aa2" opacity=".7"/>`, 'p-sun');
  };
  const hill = (cls, d, fill) => `<svg class="p-hill ${cls}" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="${fill}"/></svg>`;
  const butterfly = () => svgBox('0 0 40 30',
    `<g class="p-flap"><path d="M20 15C12 2 2 4 3 12c1 7 10 6 17 3z" fill="#ff8fc8" stroke="#d6559f" stroke-width="1.200"/><path d="M20 15C28 2 38 4 37 12c-1 7-10 6-17 3z" fill="#ffa8d6" stroke="#d6559f" stroke-width="1.200"/>
     <path d="M20 16C12 18 6 26 11 28c5 1 8-6 9-12zM20 16c8 2 14 10 9 12-5 1-8-6-9-12z" fill="#b48cff" stroke="#7f55d6" stroke-width="1.200"/></g>
     <rect x="19" y="8" width="2.400" height="16" rx="1.200" fill="#4b3557"/>`, 'p-bfly');
  const bird = () => svgBox('0 0 40 24',
    `<g class="p-flap"><path d="M2 14C8 4 16 6 20 14 24 6 32 4 38 14 32 11 26 12 20 18 14 12 8 11 2 14z" fill="#6a5acd" opacity=".75"/></g>`, 'p-bird');

  const landscape = () => {
    const defs = `<svg class="p-defs" width="0" height="0" aria-hidden="true"><defs>
      <radialGradient id="pp-bub" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="#fff" stop-opacity=".25"/><stop offset=".7" stop-color="#9fdcff" stop-opacity=".35"/><stop offset="1" stop-color="#e7b3ff" stop-opacity=".75"/></radialGradient>
      <linearGradient id="pp-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <pattern id="pp-tuft" width="96" height="40" patternUnits="userSpaceOnUse">
        <path d="M6 40q2-18 7-26 1 14 5 26zM16 40q4-14 12-18-3 10-4 18z" fill="#4cb85a"/><path d="M8 40q0-14 4-20 1 10 3 20z" fill="#7ee08a"/>
        <path d="M48 40q2-20 8-28 1 16 5 28zM60 40q5-12 13-14-4 8-5 14z" fill="#4cb85a"/><path d="M52 40q0-12 3-18 2 8 3 18z" fill="#7ee08a"/>
        <rect x="76" y="20" width="2.400" height="20" fill="#3f9e63"/><circle cx="77" cy="17" r="6" fill="#ff8fc8"/><circle cx="77" cy="17" r="2.400" fill="#ffd23f"/>
        <rect x="30" y="26" width="2.400" height="14" fill="#3f9e63"/><circle cx="31" cy="23" r="5" fill="#fff"/><circle cx="31" cy="23" r="2" fill="#ffd23f"/>
      </pattern>
      <pattern id="pp-fence" width="30" height="46" patternUnits="userSpaceOnUse">
        <path d="M5 46V12l6-7 6 7v34z" fill="#fbf1de"/><path d="M12 46V12l5 0v34z" fill="#eadbbc"/>
      </pattern></defs></svg>`;
    const back = `<div class="p-backdrop" aria-hidden="true" data-layout-ok>${defs}
      <div class="p-sky"></div>
      ${sunArt()}
      ${cloud('p-cloud p-c1')}${cloud('p-cloud p-c2')}${cloud('p-cloud p-c3')}${bird()}
      ${hill('p-h1', 'M0 130C120 50 260 60 380 110S640 40 780 80 940 90 1000 70V200H0Z', '#c3ead2')}
      ${hill('p-h2', 'M0 100C140 40 280 90 420 70S700 30 840 80 960 70 1000 60V200H0Z', '#a5e0b4')}
      ${tree('p-ftree p-ft1', 0)}${tree('p-ftree p-ft2', 0)}${tree('p-ftree p-ft3', 0)}
      ${hill('p-h3', 'M0 90C150 40 300 60 460 80S760 40 1000 90V200H0Z', '#85d68f')}
      <div class="p-ground"></div>
      <svg class="p-path" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true"><path d="M178 0C186 40 150 80 70 120H330C260 80 230 40 222 0Z" fill="#f4deaa"/><path d="M186 0C192 40 160 80 100 120H140C190 80 206 40 200 0Z" fill="#fbecc6" opacity=".8"/></svg>
      <svg class="p-fence" aria-hidden="true"><rect y="14" width="100%" height="6" fill="#eadbbc"/><rect y="32" width="100%" height="6" fill="#eadbbc"/><rect width="100%" height="46" fill="url(#pp-fence)"/></svg>
      <div class="p-mid">${tree('p-tree p-t1', 1)}${tree('p-tree p-t2', 1)}${bushArt('p-bush p-b1', '#ff8fc8')}${bushArt('p-bush p-b2', '#ffd966')}</div>
      ${butterfly()}
    </div>`;
    const fore = `<div class="p-fore" aria-hidden="true" data-layout-ok><svg class="p-grass" width="100%" height="40"><rect width="100%" height="40" fill="url(#pp-tuft)"/></svg></div>`;
    return { back, fore };
  };

  /* ---------- equipment art (viewBox 400 x 300, shared outline #4b3557) ---------- */
  const WOOD = ['#f0a04b', '#ffd08a', '#cf7a2e'], PINK = ['#ff7fbe', '#ffc2e2', '#e0559c'], PURP = ['#a97dff', '#cdb6ff', '#7f55d6'];
  const swingFrame = svgBox('0 0 400 300',
    `<ellipse cx="200" cy="286" rx="178" ry="8" fill="#3b2a5a" opacity=".16"/>
     ${bar(70, 42, 26, 284, 16, ...WOOD)}${bar(70, 42, 114, 284, 16, ...WOOD)}${bar(330, 42, 286, 284, 16, ...WOOD)}${bar(330, 42, 374, 284, 16, ...WOOD)}
     ${bar(52, 42, 348, 42, 22, ...WOOD)}
     <circle class="o" cx="52" cy="42" r="7" fill="#ffd23f"/><circle class="o" cx="348" cy="42" r="7" fill="#ffd23f"/>
     <rect class="o" x="150" y="52" width="9" height="9" rx="3" fill="#cfd4e6"/><rect class="o" x="241" y="52" width="9" height="9" rx="3" fill="#cfd4e6"/>`, 'p-eq');
  const swingSeat = svgBox('0 0 120 159',
    `<path class="p-chain" d="M14 0V146M106 0V146" stroke="#4b3557" stroke-width="5" stroke-dasharray="7 4" fill="none"/>
     <path class="p-chain" d="M14 0V146M106 0V146" stroke="#d6dcf0" stroke-width="2.500" stroke-dasharray="7 4" stroke-dashoffset="-1" fill="none"/>
     <rect class="o" x="0" y="144" width="120" height="14" rx="7" fill="#ff7fbe"/><rect x="6" y="146" width="108" height="4" rx="2" fill="#ffc2e2"/><rect x="8" y="153" width="104" height="3" rx="1.500" fill="#e0559c"/>`, 'p-seatart');
  const CHUTE = [176, 106, 258, 106, 244, 246, 334, 262];
  const slideArt = (() => {
    const rungs = Array.from({ length: 8 }, (_, i) => {
      const y = 262 - i * 24, t = (284 - y) / 192, xl = 40 + 52 * t, xr = 74 + 52 * t;
      return bar(xl, y, xr, y, 7, ...WOOD);
    }).join('');
    const [px, py] = bez(CHUTE, .62);
    return svgBox('0 0 400 300',
      `<ellipse cx="220" cy="286" rx="190" ry="8" fill="#3b2a5a" opacity=".16"/>
       ${bar(184, 98, 186, 284, 12, ...PURP)}${bar(f1(px), f1(py), f1(px), 284, 10, ...PURP)}
       <polygon class="o" points="${ribbon(CHUTE, 38, 0)}" fill="${PINK[0]}"/>
       <polygon points="${ribbon(CHUTE, 9, -10)}" fill="${PINK[1]}"/><polygon points="${ribbon(CHUTE, 9, 12)}" fill="${PINK[2]}"/>
       <polygon class="o" points="${ribbon(CHUTE, 7, -19)}" fill="${PURP[0]}"/>
       ${bar(40, 284, 92, 92, 10, ...WOOD)}${bar(74, 284, 126, 92, 10, ...WOOD)}${rungs}
       ${bar(88, 96, 176, 96, 14, ...PURP)}
       ${bar(104, 92, 104, 46, 8, ...PURP)}${bar(168, 92, 168, 46, 8, ...PURP)}${bar(100, 52, 172, 52, 8, ...PURP)}
       <circle class="o" cx="104" cy="44" r="6" fill="#ffd23f"/><circle class="o" cx="168" cy="44" r="6" fill="#ffd23f"/>`, 'p-eq');
  })();
  const slideSpeed = svgBox('0 0 400 300',
    [-30, -12, 8].map((o, i) => `<polyline class="p-speedline" points="${ribbon(CHUTE, 0.1, o - 22, 12).split(' ').slice(0, 13).join(' ')}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="14 26" style="animation-delay:-${i * .15}s"/>`).join(''), 'p-speed');
  const leafPile = svgBox('0 0 100 44',
    `<ellipse cx="50" cy="38" rx="48" ry="8" fill="#3b2a5a" opacity=".14"/>
     <path class="o" d="M6 40C8 18 30 8 52 12 76 10 94 22 94 40z" fill="#ff9f43"/>
     <path d="M12 38C16 22 32 16 48 18c-12 4-20 12-24 20z" fill="#ffd08a"/><path d="M96 40C94 26 84 16 70 14c8 8 12 16 12 26z" fill="#d9692a"/>
     <path d="M30 40c0-8 6-12 12-12s8 6 6 12z" fill="#f6c344"/><path d="M60 40c0-8 6-14 12-12s6 8 4 12z" fill="#e8704a"/>`, 'p-pile');

  const seesawBase = svgBox('0 0 400 300',
    `<ellipse cx="200" cy="286" rx="150" ry="8" fill="#3b2a5a" opacity=".16"/>
     <polygon class="o" points="168,284 232,284 206,214 194,214" fill="${PURP[0]}"/><polygon points="196,218 204,218 200,282 178,282" fill="${PURP[1]}"/><polygon points="212,218 206,218 222,282 230,282" fill="${PURP[2]}"/>
     <rect class="o" x="160" y="278" width="80" height="10" rx="5" fill="${PURP[2]}"/>
     <circle class="o" cx="200" cy="210" r="11" fill="#ffd23f"/><circle cx="196" cy="206" r="3.500" fill="#fff6a8"/>`, 'p-eq');
  const plankArt = svgBox('0 0 340 20',
    `<rect class="o" x="2" y="2" width="336" height="16" rx="8" fill="${WOOD[0]}"/><rect x="10" y="4.500" width="320" height="4" rx="2" fill="${WOOD[1]}"/><rect x="10" y="13" width="320" height="3" rx="1.500" fill="${WOOD[2]}"/>
     <path class="o" d="M74 4V-18H98V4" fill="none"/><path class="o" d="M242 4V-18H266V4" fill="none"/>
     <rect class="o" x="68" y="-24" width="36" height="8" rx="4" fill="#ff7fbe"/><rect class="o" x="236" y="-24" width="36" height="8" rx="4" fill="#ff7fbe"/>`, 'p-plankart');

  const STRAW = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 38C9 32 5 22 6 15c1-5 6-7 14-4 8-3 13-1 14 4 1 7-3 17-14 23z" fill="#e0344f" stroke="#4b3557" stroke-width="2" stroke-linejoin="round"/><path d="M26 18c2 6-1 12-6 16 7-3 12-10 11-19z" fill="#bd2342" opacity=".55"/><path d="M11 15c0-3 2-4 4-4" stroke="#ff9aa8" stroke-width="2.500" fill="none" stroke-linecap="round"/><path d="M12 8c3-3 6-2 8 1 2-3 6-4 9-1-3 1-6 1-9 4-3-2-6-3-8-4z" fill="#4cb85a" stroke="#4b3557" stroke-width="1.600" stroke-linejoin="round"/><g fill="#ffe27a"><circle cx="15" cy="20" r="1.300"/><circle cx="22" cy="19" r="1.300"/><circle cx="18" cy="26" r="1.300"/><circle cx="24" cy="27" r="1.300"/></g></svg>';
  const HAND = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M17 26V10a5 5 0 0 1 10 0v15h2a6 6 0 0 1 6 1.500 5 5 0 0 1 5 2.500 5 5 0 0 1 4 5.500V42c0 8-6 13-14 13h-6c-6 0-9-3-12-8l-6-10a4.500 4.500 0 0 1 7-5l4 4z" fill="#ffe3cf" stroke="#4b3557" stroke-width="2.500" stroke-linejoin="round"/><path d="M20 12v10" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>';
  const HEART_MINI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15.500 2 11.500 2 8.200a5 5 0 0 1 10-1.200 5 5 0 0 1 10 1.200C22 11.500 19 15.500 12 21z" fill="#ff5fa5" stroke="#fff" stroke-width="2"/></svg>';
  const WAND = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M24 30L34 54" stroke="#4b3557" stroke-width="9" stroke-linecap="round"/><path d="M24 30L34 54" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/><circle cx="21" cy="18" r="13" fill="#e8f7ff" fill-opacity=".5" stroke="#4b3557" stroke-width="7"/><circle cx="21" cy="18" r="13" fill="none" stroke="#b48cff" stroke-width="3.500"/><path d="M13 14a9 9 0 0 1 6-5" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>';

  // Hiding places: outlined art with shade and highlight (viewBox 130 x 120)
  const cover = body => `<svg viewBox="0 0 130 120" aria-hidden="true">${body}</svg>`;
  const TREE = cover(`<ellipse cx="65" cy="116" rx="44" ry="5" fill="#3b2a5a" opacity=".2"/><rect x="52" y="74" width="26" height="44" rx="8" fill="${OL}" stroke="${OL}" stroke-width="5"/><rect x="54" y="76" width="22" height="42" rx="6" fill="#b9824a"/><rect x="66" y="76" width="10" height="42" rx="5" fill="#8a5a32"/>
    ${blobs([[38, 62, 32], [92, 62, 32], [65, 40, 36], [65, 72, 34]], '#58c97c', '#3a9e5f', '#b9f2c6')}<g fill="#ff7b8f"><circle cx="40" cy="52" r="5"/><circle cx="84" cy="44" r="5"/><circle cx="74" cy="82" r="5"/></g>`);
  const bush = dot => cover(`<ellipse cx="65" cy="116" rx="56" ry="5" fill="#3b2a5a" opacity=".2"/>${blobs([[30, 84, 28], [100, 84, 28], [48, 58, 30], [84, 58, 30], [65, 86, 30]], '#62d083', '#3f9e63', '#c4f5d0')}<g fill="${dot}"><circle cx="38" cy="62" r="7"/><circle cx="88" cy="70" r="7"/><circle cx="60" cy="92" r="7"/><circle cx="104" cy="98" r="6"/></g>`);
  const HIDE_SLIDE = cover(`<ellipse cx="65" cy="116" rx="54" ry="5" fill="#3b2a5a" opacity=".2"/>
    <rect class="o" x="14" y="42" width="100" height="74" rx="10" fill="#ffd966"/><rect x="18" y="46" width="92" height="9" rx="4" fill="#fff0a8"/><rect x="18" y="104" width="92" height="9" rx="4" fill="#e6b53c"/>
    <path class="o" d="M6 48L64 8L122 48Z" fill="#a97dff"/><path d="M64 12L118 47H96z" fill="#7f55d6"/><path d="M14 46L60 14" stroke="#cdb6ff" stroke-width="4" stroke-linecap="round"/>
    <path d="M32 52C76 56 62 104 120 104" stroke="${OL}" stroke-width="34" fill="none" stroke-linecap="round"/><path d="M32 52C76 56 62 104 120 104" stroke="#ff7fbe" stroke-width="28" fill="none" stroke-linecap="round"/><path d="M32 46C80 50 70 96 120 96" stroke="#ffc2e2" stroke-width="6" fill="none" stroke-linecap="round"/>`);

  /* ---------- who is at the park ---------- */
  const visitors = [];
  let crew = [];
  // A friendly neighbor pet with a species and name nobody else in the group has.
  const visitor = group => {
    const fresh = PP.SPECIES.filter(s => !group.some(p => p.species === s.id));
    const pet = PP.newPet(PP.pick(fresh.length ? fresh : PP.SPECIES).id);
    const sp = PP.SPECIES.find(s => s.id === pet.species);
    const names = sp.names.filter(n => !group.some(p => p.name === n));
    if (names.length) pet.name = PP.pick(names);
    return pet;
  };
  const gather = () => {
    const cur = PP.cur() || PP.newPet('cat');
    const group = [cur, ...PP.shuffle(PP.S.pets.filter(p => p.id !== cur.id)).slice(0, 2)];
    for (let i = 0; group.length < 3; i++) {
      if (!visitors[i] || group.some(p => p.name === visitors[i].name)) visitors[i] = visitor(group);
      group.push(visitors[i]);
    }
    return group;
  };

  // A pet standing in the scene; x and y are the percent position of its feet.
  const petAt = (host, pet, x, y, tag = 'div') => {
    const n = node(host, tag, 'p-pet', `<div class="p-art">${PP.petSVG(pet, 'happy')}</div>`);
    const art = n.firstElementChild || n;
    if (tag === 'button') n.setAttribute('aria-label', pet.name);
    art.style.setProperty('--d', '-' + (PP.rand(0, 24) / 10) + 's');
    const at = (px, py) => { n.style.left = px + '%'; n.style.top = py + '%'; };
    at(x, y);
    return {
      pet, el: n, art, at,
      look(mood) { art.innerHTML = PP.petSVG(pet, mood); },
      trick(move) {
        art.classList.remove('wobble', ...MOVES.map(m => 'trick-' + m));
        void art.offsetWidth;
        art.classList.add('trick-' + move);
      },
    };
  };

  /* ---------- activities: each gets a kit, builds into kit.play, calls kit.finish ---------- */
  const swings = k => {
    const GOAL = 8;
    const rig = k.rig(swingFrame);
    const swing = node(rig, 'div', 'p-swing', swingSeat);
    const rider = petAt(swing, k.pets[0], 50, 92);
    rider.el.classList.add('p-onseat');
    const fans = [petAt(rig, k.pets[1], 11, 95), petAt(rig, k.pets[2], 89, 95)];
    const btn = node(k.play, 'button', 'p-action p-push', '🤚 Push!');
    btn.setAttribute('aria-label', 'Push the swing');
    const score = node(k.play, 'span', 'p-score', '⭐ 0 / ' + GOAL);
    const meter = node(k.play, 'span', 'p-meter', '<b>Height</b><i><u></u></i>');
    meter.setAttribute('aria-hidden', 'true');
    const fill = PP.$('u', meter);
    k.state.quiet = true;
    k.hint(() => btn);
    let amp = 6, phase = 0, counted = -1, big = 0, then = null, raf = 0, nagged = 0;
    const ready = () => Math.sin(phase) > 0.35 && Math.floor(phase / (2 * Math.PI)) !== counted;
    const step = now => {
      const dt = then === null ? 16 : PP.clamp(now - then, 0, 50); then = now;
      phase += dt * 2 * Math.PI / 2400;
      amp = Math.max(6, amp - dt * 0.0003);
      swing.style.transform = `rotate(${(amp * Math.sin(phase)).toFixed(2)}deg)`;
      fill.style.width = (100 * (amp - 6) / 38).toFixed(0) + '%';
      btn.classList.toggle('p-ready', ready());
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    PP.onLeave(() => cancelAnimationFrame(raf));
    k.play.onpointerdown = () => {
      if (big >= GOAL) return;
      squash(btn); squash(rider.el);
      if (!ready()) {
        amp = Math.min(44, amp + 1);
        PP.sfx.pop();
        if (Date.now() - nagged > 4000) { nagged = Date.now(); k.say('Wait for the swing to come back, then push!'); }
        return;
      }
      counted = Math.floor(phase / (2 * Math.PI));
      amp = Math.min(44, amp + 5);
      big++;
      score.textContent = `⭐ ${big} / ${GOAL}`;
      restart(meter, 'bounce');
      k.giggle(rider);
      k.sparksAt(rider.el, ['star', 'heart']);
      PP.sfx.swoosh();
      k.say(`Wheee! ${big}!`);
      rider.look('joy');
      k.later(() => rider.look('happy'), 900);
      fans[big % 2].trick('jump');
      if (big >= GOAL) k.finish('Eight big swings! You are a super pusher!');
    };
    k.say(`${k.pets[0].name} is on the swing! Tap to push when the swing comes back to you.`);
  };

  const slide = k => {
    const rig = k.rig(slideArt);
    const speed = node(rig, 'div', 'p-speedbox', slideSpeed);
    speed.setAttribute('aria-hidden', 'true');
    const pile = node(rig, 'div', 'p-pilebox', leafPile);
    pile.setAttribute('aria-hidden', 'true');
    const homes = [38, 50, 62], homeY = 95;
    const turns = new Set();
    let busy = false;
    const pct = (x, y) => [f1(x / 4), f1(y / 3)];
    const riders = k.pets.map((pet, i) => {
      const r = petAt(rig, pet, homes[i], homeY, 'button');
      r.el.onclick = () => ride(r, i);
      return r;
    });
    k.hint(() => { const i = riders.findIndex((r, n) => !turns.has(n)); return i < 0 ? null : riders[i].el; });
    const chute = [.12, .38, .62, .84].map(t => { const [x, y] = bez(CHUTE, t); return pct(x, y - 4); });
    const ride = (r, i) => {
      if (busy) return;
      if (turns.has(i)) {
        k.giggle(r); r.trick('wave');
        k.say(`${r.pet.name} had a turn! Tap a friend who is waiting.`);
        return;
      }
      busy = true; turns.add(i);
      r.el.classList.add('p-riding');
      // [x, y, ms, easing, what happens on arrival]
      const path = [
        [...pct(57, 288), 500, 'ease-in-out', () => k.say('Climb, climb, climb!')],
        [...pct(70, 240), 450, 'ease-out', PP.sfx.pop],
        [...pct(83, 192), 450, 'ease-out', PP.sfx.pop],
        [...pct(96, 144), 450, 'ease-out', PP.sfx.pop],
        [...pct(130, 90), 600, 'ease-in-out', () => { r.look('joy'); k.say('Wheee!'); PP.sfx.sparkle(); rig.classList.add('p-sliding'); }],
        [...chute[0], 300, 'ease-in', PP.sfx.swoosh],
        [...chute[1], 220, 'linear'],
        [...chute[2], 200, 'linear'],
        [...chute[3], 200, 'linear'],
        [...pct(352, 276), 240, 'ease-out', () => {
          rig.classList.remove('p-sliding');
          PP.sfx.splash(); r.trick('jump'); k.giggle(r);
          k.sparksAt(r.el, ['leaf', 'star', 'leaf', 'sparkle']);
          ['🍂', '🍁', '🍂'].forEach((leaf, n) => k.burst(r.el, leaf, (n - 1) * 60));
          k.say(`${turns.size} ${turns.size === 1 ? 'slide' : 'slides'}!`);
        }],
      ];
      const next = n => {
        if (n < path.length) {
          const [x, y, ms, ease, then] = path[n];
          r.el.style.transition = `left ${ms}ms ${ease}, top ${ms}ms ${ease}`;
          r.at(x, y);
          // Linger in the leaf pile before walking back.
          k.later(() => {
            if (then) then();
            if (n === path.length - 1) k.later(() => next(n + 1), 1300);
            else next(n + 1);
          }, ms);
          return;
        }
        r.look('happy');
        r.el.classList.remove('p-riding');
        r.at(homes[i], homeY);
        r.el.classList.add('p-had');
        busy = false;
        if (turns.size === riders.length) k.finish(`Everybody had a turn! We counted ${turns.size} slides!`);
      };
      next(0);
    };
    k.say('Tap a friend to climb the ladder and slide down!');
  };

  const seesaw = k => {
    const GOAL = 10;
    const rig = k.rig(seesawBase);
    const plank = node(rig, 'div', 'p-plank', plankArt);
    const sides = [petAt(plank, k.pets[0], 13, 0), petAt(plank, k.pets[1], 87, 0)];
    petAt(rig, k.pets[2], 50, 67);
    const score = node(k.play, 'span', 'p-score', '⭐ 0 / ' + GOAL);
    let up = 0, count = 0, busy = false;
    const zones = [0, 1].map(i => {
      const z = node(k.play, 'button', 'p-zone p-zone' + i, '<span>👇</span>');
      z.setAttribute('aria-label', `Bounce ${sides[i].pet.name}`);
      z.dataset.nosquash = '1';
      z.onclick = () => tap(i);
      return z;
    });
    k.hint(() => zones[up]);
    const dust = side => {
      const d = node(rig, 'div', 'p-dust', '<i></i><i></i><i></i>');
      d.setAttribute('aria-hidden', 'true');
      d.style.left = (side === 0 ? 10 : 90) + '%';
      setTimeout(() => d.remove(), 900);
    };
    const tilt = () => {
      plank.style.transform = `rotate(${up === 0 ? 12 : -12}deg)`;
      zones.forEach((z, i) => z.classList.toggle('p-ready', i === up));
    };
    const tap = i => {
      if (busy || count >= GOAL) return;
      squash(sides[i].el);
      if (i !== up) {
        PP.sfx.oops(); restart(sides[i].art, 'wobble');
        k.say('Tap the friend who is up high!');
        return;
      }
      busy = true; count++; up = 1 - up;
      tilt();
      PP.sfx.boing();
      const flyer = sides[up], landed = 1 - up;
      flyer.trick('jump'); flyer.look('joy');
      k.giggle(flyer);
      k.later(() => { dust(landed); squash(sides[landed].el); k.sparksAt(sides[landed].el, ['star', 'sparkle']); }, 360);
      score.textContent = `⭐ ${count} / ${GOAL}`;
      k.say(`${count}!`);
      k.later(() => { busy = false; flyer.look('happy'); }, 650);
      if (count >= GOAL) k.finish('Ten bouncy bounces! Up and down, up and down!');
    };
    tilt();
    k.say(`Seesaw time! Tap the friend who is up high.`);
  };

  const BUBBLE = svgBox('0 0 100 100',
    `<circle cx="50" cy="50" r="47" fill="url(#pp-bub)" stroke="#fff" stroke-width="3" stroke-opacity=".9"/>
     <path d="M16 56a36 36 0 0 0 40 30" stroke="#ffb3e6" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/><path d="M84 40a36 36 0 0 0-30-26" stroke="#8fdcff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
     <path d="M22 36a30 30 0 0 1 18-18" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="74" cy="72" r="4" fill="#fff" opacity=".85"/>`, 'p-bubart');

  const bubbles = k => {
    const GOAL = 20, me = PP.S.settings.childName || 'Briar';
    const pets = k.pets.map((p, i) => petAt(k.play, p, [52, 71, 89][i], 95));
    const wand = node(k.play, 'button', 'p-action p-wand p-ready', `${WAND}<span>Blow!</span>`);
    wand.setAttribute('aria-label', 'Blow bubbles');
    const score = node(k.play, 'span', 'p-score', '🫧 0 / ' + GOAL);
    const live = [];
    let pops = 0;
    k.hint(() => live[0] || wand);
    const pop = (b, jumper) => {
      const i = live.indexOf(b);
      if (i < 0 || pops >= GOAL) return;
      live.splice(i, 1);
      const a = k.play.getBoundingClientRect(), r = b.getBoundingClientRect();
      const x = r.left - a.left + r.width / 2, y = r.top - a.top + r.height / 2;
      const ring = node(k.play, 'span', 'p-ring');
      ring.setAttribute('aria-hidden', 'true');
      ring.style.left = x + 'px'; ring.style.top = y + 'px'; ring.style.width = r.width + 'px';
      setTimeout(() => ring.remove(), 420);
      sparks(k.play, x, y, ['drop', 'drop', 'sparkle'], 8);
      b.remove();
      pops++;
      PP.sfx.pop();
      score.textContent = `🫧 ${pops} / ${GOAL}`;
      const friend = jumper || PP.pick(pets);
      friend.trick('jump');
      if (pops % 5 === 0) k.giggle(friend);
      k.say(jumper ? `${jumper.pet.name} got one! ${pops}!` : `${pops}!`);
      if (pops >= GOAL) k.finish(`Twenty pops! ${me} and the pets popped them all!`);
    };
    wand.onclick = () => {
      if (pops >= GOAL) return;
      PP.sfx.sparkle();
      for (let i = 0; i < 4 && live.length < 14; i++) {
        const b = node(k.play, 'button', 'p-bubble', BUBBLE);
        b.setAttribute('aria-label', 'Pop the bubble');
        b.style.left = (3 + i * 22 + PP.rand(0, 14)) + '%';
        b.style.top = PP.rand(48, 66) + '%';
        b.style.animationDuration = PP.rand(7, 10) + 's';
        b.dataset.nosquash = '1';
        b.onpointerdown = b.onclick = () => pop(b);
        live.push(b);
        k.later(() => { const n = live.indexOf(b); if (n >= 0) { live.splice(n, 1); b.remove(); } }, 10000);
      }
    };
    // The pets help now and then, but the child does most of the popping.
    k.every(() => { if (live.length > 1) pop(live[0], PP.pick(pets)); }, 5000);
    k.say(`Tap the wand to blow bubbles. Then ${me}, pop them!`);
  };

  const picnic = k => {
    const [n, total] = [[2, 4], [3, 6], [3, 9], [3, 12], [3, 15]][PP.difficulty('count') - 1];
    k.play.innerHTML = '<div class="p-picnic"><div class="p-basket"><span class="p-handle" aria-hidden="true"></span><div class="p-snacks"></div></div><div class="p-friends"></div></div>';
    if (total >= 12) k.$('.p-picnic').classList.add('p-lots');
    const basket = k.$('.p-snacks'), row = k.$('.p-friends');
    let held = null, missed = false, over = false;
    const hold = s => {
      if (held) held.classList.remove('on');
      held = s;
      if (s) s.classList.add('on');
    };
    const addSnack = () => {
      const s = node(basket, 'button', 'p-snack', STRAW);
      s.setAttribute('aria-label', 'Strawberry');
      s.onclick = () => { if (over) return; hold(s); PP.sfx.pop(); k.say('Now tap a plate!'); };
    };
    const friends = k.pets.slice(0, n).map(pet => {
      const col = node(row, 'div', 'p-friend');
      const who = petAt(col, pet, 0, 0);
      const plate = node(col, 'button', 'p-plate');
      const foot = node(col, 'div', 'p-foot');
      const num = node(foot, 'b', 'p-num');
      const back = node(foot, 'button', 'p-return', '↩️');
      back.setAttribute('aria-label', `Take one back from ${pet.name}`);
      const f = { pet, who, plate, num, back, count: 0 };
      plate.setAttribute('aria-label', `${pet.name}'s plate`);
      plate.onclick = () => {
        if (over) return;
        if (!held) { restart(plate, 'wobble'); k.say('Tap a strawberry first!'); return; }
        held.remove(); held = null;
        f.count++;
        show(f);
        PP.sfx.munch(); restart(plate, 'bounce');
        squash(who.el);
        k.say(`${pet.name} has ${f.count}.`);
        if (!basket.children.length) k.later(check, 1300);
      };
      back.onclick = () => {
        if (over || !f.count) return;
        f.count--;
        show(f);
        addSnack();
        PP.sfx.pop();
        k.say(`${pet.name} gave one back. Now ${pet.name} has ${f.count}.`);
      };
      return f;
    });
    k.hint(() => held ? friends[0].plate : basket.firstElementChild);
    const show = f => {
      f.plate.innerHTML = STRAW.repeat(f.count);
      f.plate.classList.toggle('p-many', f.count > 4);
      f.num.textContent = f.count;
      f.back.disabled = !f.count;
    };
    const check = () => {
      if (over || basket.children.length) return;
      const most = friends.reduce((a, b) => b.count > a.count ? b : a);
      const least = friends.reduce((a, b) => b.count < a.count ? b : a);
      if (most.count !== least.count) {
        if (!missed) PP.result('count', false);
        missed = true;
        PP.sfx.oops(); restart(most.plate, 'wobble'); restart(least.plate, 'wobble');
        k.say(`Hmm. ${most.pet.name} has ${most.count} and ${least.pet.name} has ${least.count}. Take one back from ${most.pet.name} and give it to ${least.pet.name}.`);
        return;
      }
      over = true;
      if (!missed) PP.result('count', true);
      friends.forEach(f => { f.who.look('eat'); f.who.trick('jump'); });
      PP.sfx.munch();
      k.finish(`Fair share! ${total} strawberries for ${n} friends is ${most.count} each!`);
    };
    friends.forEach(show);
    for (let i = 0; i < total; i++) addSnack();
    k.say(`Picnic time! Share ${total} strawberries so each friend gets the same. Tap a strawberry, then tap a plate.`);
  };

  const hide = k => {
    const SPOTS = [[17, 72, TREE, 'tree'], [50, 70, HIDE_SLIDE, 'slide'], [83, 72, TREE, 'tree'],
      [17, 96, bush('#ff8fc8'), 'pink bush'], [50, 96, bush('#ffd966'), 'yellow bush'], [83, 96, bush('#b48cff'), 'purple bush']];
    const spots = SPOTS.map(([x, y, art, name]) => {
      const b = node(k.play, 'button', 'p-spot', `<div class="p-hider"></div><div class="p-cover">${art}</div>`);
      b.style.left = x + '%'; b.style.top = y + '%';
      if (y < 90) b.classList.add('p-far');
      b.setAttribute('aria-label', `Look behind the ${name}`);
      const spot = { b, name, pet: null, found: false, hider: b.firstElementChild || b };
      b.onclick = () => look(spot);
      return spot;
    });
    PP.shuffle(spots).slice(0, k.pets.length).forEach((s, i) => {
      s.pet = k.pets[i];
      s.hider.innerHTML = PP.petSVG(s.pet, 'happy');
    });
    const score = node(k.play, 'span', 'p-score', `👀 0 / ${k.pets.length}`);
    let found = 0;
    const hidden = () => spots.filter(s => s.pet && !s.found);
    k.hint(() => { const s = spots.find(x => !x.found); return s ? s.b : null; });
    const peek = () => {
      const s = PP.pick(hidden());
      if (!s) return;
      s.b.classList.add('p-peek');
      k.later(() => s.b.classList.remove('p-peek'), 1100);
    };
    const look = s => {
      if (s.found) { PP.sfx.voice(s.pet.species); restart(s.b, 'bounce'); return; }
      if (!s.pet) {
        PP.sfx.oops(); restart(s.b, 'wobble'); k.burst(s.b, '🦋');
        k.say(`Just a butterfly behind the ${s.name}! Watch for someone peeking.`);
        k.later(peek, 700);
        return;
      }
      s.found = true; found++;
      s.hider.innerHTML = PP.petSVG(s.pet, 'joy');
      s.b.classList.add('p-found');
      score.textContent = `👀 ${found} / ${k.pets.length}`;
      PP.sfx.yay(); PP.sfx.voice(s.pet.species); k.burst(s.b, PP.pick(GIGGLES));
      k.sparksAt(s.b, ['heart', 'star', 'sparkle']);
      k.say(`Found you, ${s.pet.name}!`);
      if (found === k.pets.length) k.finish('You found everybody! What a great seeker!');
    };
    k.every(peek, 2600);
    k.say('Hide and seek! Your friends are hiding. Tap a hiding spot to find them.');
  };

  const BALL = svgBox('0 0 100 130',
    `<path d="M50 0V38" stroke="${OL}" stroke-width="3" stroke-linecap="round"/>
     <circle class="o" cx="50" cy="84" r="42" fill="#cfd6ff"/>
     <path d="M26 56a42 42 0 0 1 48 0M12 80h76M14 100a42 42 0 0 0 72 0M50 42v84M30 50C22 76 26 104 38 122M70 50c8 26 4 54-8 72" stroke="#fff" stroke-width="2" fill="none" opacity=".75"/>
     <path d="M62 56a28 28 0 0 1 14 40 42 42 0 0 1-30 30 42 42 0 0 0 32-62z" fill="#9aa5ee" opacity=".7"/>
     <path d="M24 70a30 30 0 0 1 18-26" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/>
     <g class="p-glints"><path d="M82 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff6a8"/><path d="M14 40l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/></g>`, 'p-ballart');

  const dance = k => {
    const BEATS = 72, TUNE = [0, 2, 4, 2, 5, 4, 2, 4, 0, 3, 5, 3, 7, 5, 4, 2];
    const COLORS = ['#ff6fd0', '#5fe0ff', '#ffe566', '#8effa0', '#b48cff'];
    const tiles = Array.from({ length: 16 }, () => '<i></i>').join('');
    k.play.innerHTML = `<div class="p-disco" aria-hidden="true" data-layout-ok>
        <b class="p-beam p-beam1"></b><b class="p-beam p-beam2"></b><b class="p-beam p-beam3"></b><b class="p-beam p-beam4"></b>
        <div class="p-ball">${BALL}</div><div class="p-floor">${tiles}</div></div>
      <div class="p-timer"><i></i></div>`;
    const disco = k.$('.p-disco');
    const tileEls = Array.from(k.play.querySelectorAll('.p-floor i'));
    const bar = k.$('.p-timer > i');
    const dancers = k.pets.map((pet, i) => {
      const d = petAt(k.play, pet, [19, 50, 81][i], i === 1 ? 92 : 82, 'button');
      let move = i;
      d.el.classList.add('p-dancer');
      d.look('joy');
      d.trick(MOVES[move]);
      d.el.onclick = () => {
        move = (move + 1) % MOVES.length;
        d.trick(MOVES[move]);
        k.giggle(d);
        k.sparksAt(d.el, ['star', 'heart', 'sparkle']);
      };
      return d;
    });
    k.hint(() => dancers[0].el);
    const light = () => {
      const picks = PP.shuffle(tileEls.slice()).slice(0, 4);
      picks.forEach(t => {
        t.style.setProperty('--c', PP.pick(COLORS));
        t.classList.add('on');
        k.later(() => t.classList.remove('on'), 420);
      });
    };
    let beat = 0;
    const stop = k.every(() => {
      PP.sfx.note(TUNE[beat % TUNE.length]);
      if (beat % 2 === 0) PP.sfx.pop();
      if (beat % 4 === 0) k.burst(PP.pick(dancers).el, PP.pick(['🎵', '🎶', '⭐', '💖']));
      if (beat % 24 === 23) PP.confetti();
      restart(disco, 'p-beat');
      light();
      beat++;
      bar.style.width = (100 * beat / BEATS) + '%';
      if (beat >= BEATS) { stop(); k.finish('What a dance party! Everybody has happy feet!'); }
    }, 420);
    k.say('Dance party! Tap a friend to change their dance move.');
  };

  const ACTIVITIES = [
    { id: 'swings', name: 'Swings', emoji: '🎠', hearts: 3, color: '#ffd1e8', play: swings },
    { id: 'slide', name: 'Slide', emoji: '🛝', hearts: 2, color: '#ffe3a3', play: slide },
    { id: 'seesaw', name: 'Seesaw', emoji: '⚖️', hearts: 2, color: '#d9ccff', play: seesaw },
    { id: 'bubbles', name: 'Bubbles', emoji: '🫧', hearts: 3, color: '#c4ecff', play: bubbles },
    { id: 'picnic', name: 'Picnic', emoji: '🧺', hearts: 4, color: '#ffd9c2', play: picnic },
    { id: 'hide', name: 'Hide and Seek', emoji: '🌳', hearts: 3, color: '#c9f2cf', play: hide },
    { id: 'dance', name: 'Dance Party', emoji: '💃', hearts: 4, color: '#ffc7f2', play: dance },
  ];

  /* ---------- the screen: route 'park', arg is an activity id ---------- */
  PP.SCREENS.park = (app, id) => {
    const act = ACTIVITIES.find(a => a.id === id);
    const cur = PP.cur();
    if (!act || !crew.length || (cur && crew[0].id !== cur.id)) crew = gather();
    const land = landscape();
    app.innerHTML = `<div class="p-park ${act ? 'p-in p-' + act.id + '-on' : 'p-hub'}">
      <div class="p-top"><button type="button" class="p-btn p-back" aria-label="Back to the park">⬅️</button>
        <div class="p-line" aria-live="polite"></div>
        <button type="button" class="p-btn p-voice" aria-label="Hear it again">🔊</button></div>
      <div class="p-scene">${land.back}<div class="p-play"></div>${land.fore}<div class="p-party"></div></div>
      <div class="p-menu"></div></div>`;
    const q = sel => PP.$(sel, app);
    const play = q('.p-play'), line = q('.p-line'), party = q('.p-party'), back = q('.p-back');
    let last = '', alive = true, over = false, hintTimer = 0;
    const state = { quiet: false };
    const root = q('.p-park');
    const timeouts = [], intervals = [];
    PP.onLeave(() => { alive = false; clearTimeout(hintTimer); timeouts.forEach(clearTimeout); intervals.forEach(clearInterval); });
    back.hidden = !act;
    back.onclick = () => { PP.sfx.pop(); PP.go('park'); };
    q('.p-voice').onclick = () => PP.speak(last);

    const later = (fn, ms) => timeouts.push(setTimeout(() => { if (alive) fn(); }, ms));
    const say = text => {
      if (!alive || over) return;
      last = text; line.textContent = text; PP.speak(text);
    };
    const burst = (target, text, dx = 0) => {
      const a = play.getBoundingClientRect(), r = target.getBoundingClientRect();
      PP.fx(play, r.left - a.left + r.width / 2 + dx, r.top - a.top + r.height / 3, text);
    };
    const sparksAt = (target, kinds) => {
      const a = play.getBoundingClientRect(), r = target.getBoundingClientRect();
      sparks(play, r.left - a.left + r.width / 2, r.top - a.top + r.height / 3, kinds);
    };

    // "tap here" hand: appears on the main target after ~4s without a tap, hides on tap.
    let hand = null, hintTarget = null;
    const dropHand = () => { if (hand) { hand.remove(); hand = null; } };
    const armHint = () => {
      clearTimeout(hintTimer);
      if (!hintTarget) return;
      hintTimer = setTimeout(() => {
        if (!alive || over) return;
        const t = hintTarget();
        dropHand();
        if (t && t.isConnected) { hand = node(t, 'span', 'p-hand', HAND); hand.setAttribute('aria-hidden', 'true'); }
        else armHint();
      }, 4000);
    };

    // Every tap answers at once: squash the thing tapped, particles from the tap point, a sound.
    play.addEventListener('pointerdown', e => {
      dropHand(); armHint();
      if (over || e.target.closest('.p-party')) return;
      const t = e.target.closest('button, .p-pet');
      const a = play.getBoundingClientRect();
      if (t && !t.disabled) {
        if (t.dataset.nosquash === undefined) squash(t);
      }
      sparks(play, e.clientX - a.left, e.clientY - a.top, KINDS, t ? PP.rand(5, 6) : 5);
      if (!t && !state.quiet) PP.sfx.pop();
    });
    // pressed look for touch (the :active rule does not always fire on iPad)
    let pressed = null;
    const unpress = () => { if (pressed) { pressed.classList.remove('is-pressed'); pressed = null; } };
    root.addEventListener('pointerdown', e => {
      const b = e.target.closest('button');
      if (b && !b.disabled) { unpress(); pressed = b; b.classList.add('is-pressed'); setTimeout(unpress, 380); }
    });
    ['pointerup', 'pointercancel'].forEach(ev => root.addEventListener(ev, () => setTimeout(unpress, 90)));

    if (!act) {
      const first = [];
      crew.forEach((pet, i) => {
        const friend = petAt(play, pet, [22, 50, 78][i], i === 1 ? 94 : 86, 'button');
        first.push(friend);
        friend.el.onclick = () => {
          friend.trick(PP.pick(MOVES));
          PP.sfx.voice(pet.species);
          burst(friend.el, PP.pick(GIGGLES));
          say(`${pet.name} says hi!`);
        };
      });
      hintTarget = () => first[1].el;
      ACTIVITIES.forEach(a => {
        const b = node(q('.p-menu'), 'button', 'p-card',
          `<span class="p-badge" aria-hidden="true">${a.emoji}</span><b>${a.name}</b><i class="p-hearts" aria-hidden="true">${HEART_MINI}${a.hearts}</i>`);
        b.style.setProperty('--tile', a.color);
        b.setAttribute('aria-label', `${a.name}, ${a.hearts} hearts`);
        b.onclick = () => {
          PP.sfx.pop(); squash(b);
          const r = b.getBoundingClientRect(), p = root.getBoundingClientRect();
          sparks(root, r.left - p.left + r.width / 2, r.top - p.top + r.height / 3, KINDS, 6);
          later(() => PP.go('park', a.id), 160);
        };
      });
      say(`Welcome to the park! ${crew[1].name} and ${crew[2].name} came to play. Pick something fun!`);
      armHint();
      return;
    }

    const kit = {
      play, pets: crew, say, later, burst, sparksAt, state,
      $: sel => PP.$(sel, play),
      // A bottom-anchored 4:3 stage for equipment; everything inside it scales together.
      rig: art => node(play, 'div', 'p-rig', art),
      hint(getTarget) { hintTarget = getTarget; armHint(); },
      // Returns a function that stops this repeating timer early.
      every(fn, ms) {
        const t = setInterval(() => { if (alive && !over) fn(); }, ms);
        intervals.push(t);
        return () => clearInterval(t);
      },
      giggle(friend) {
        PP.sfx.voice(friend.pet.species);
        burst(friend.el, PP.pick(GIGGLES));
      },
      // The cheerful ending: lets the last move play out, then celebrates once.
      finish(message, delay = 1600) {
        later(() => {
          if (over) return;
          const text = `${message} You earned ${act.hearts} hearts!`;
          say(text);
          over = true;
          dropHand();
          play.classList.add('p-done');
          party.innerHTML = `<div class="p-win" data-scroll-ok><div class="p-winpets">${crew.map(p => `<div class="bounce">${PP.petSVG(p, 'joy')}</div>`).join('')}</div>
            <h3>Hooray!</h3><p>${PP.esc(message)}</p>
            <div class="p-winbtns"><button type="button" class="big p-again">🔁 Again</button> <button type="button" class="big p-more">🛝 More park fun</button></div></div>`;
          PP.$('.p-again', party).onclick = () => PP.go('park', act.id);
          PP.$('.p-more', party).onclick = () => PP.go('park');
          PP.confetti();
          PP.sfx.yay();
          PP.reward(act.hearts);
          crew.filter(p => PP.S.pets.includes(p)).forEach(p => { PP.bump(p, 'fun', 15); PP.love(p, 2); });
          PP.track('park');
          PP.track('park:' + act.id);
        }, delay);
      },
    };
    act.play(kit);
  };
})();
// END park.js
