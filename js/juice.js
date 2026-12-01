/* Juice: app-wide press feedback (pressed state, squash, little particles). */
window.PP = window.PP || {};

(() => {
  const CAP = 40;
  const GLYPHS = { heart: ['♥'], star: ['★', '✦'], mix: ['♥', '★', '✦'] };
  const COLORS = ['#ff8fc8', '#ff5fa8', '#ffd966', '#b48cff', '#7fd8ff', '#8ee6b0'];
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let layer = null;

  const getLayer = () => {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement('div');
    layer.className = 'juice-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    return layer;
  };

  // Spawn 5-8 particles at viewport point (x, y). kind: heart | star | mix.
  const burst = (x, y, kind = 'mix') => {
    if (reduced() || !document.body) return;
    const host = getLayer(), glyphs = GLYPHS[kind] || GLYPHS.mix, n = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      while (host.childElementCount >= CAP) host.firstElementChild.remove();
      const p = document.createElement('span');
      const ang = (Math.PI * 2 * i) / n + Math.random() * 0.6 - 0.3, dist = 34 + Math.random() * 40;
      p.className = 'juice-p';
      p.textContent = glyphs[i % glyphs.length];
      p.style.left = x + 'px';
      p.style.top = y + 'px';
      p.style.color = COLORS[(i + Math.floor(Math.random() * COLORS.length)) % COLORS.length];
      p.style.fontSize = 14 + Math.floor(Math.random() * 10) + 'px';
      p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      p.style.setProperty('--dy', Math.sin(ang) * dist - 24 + 'px');
      p.style.setProperty('--rot', Math.floor(Math.random() * 120 - 60) + 'deg');
      const kill = () => p.remove();
      p.addEventListener('animationend', kill, { once: true });
      setTimeout(kill, 1100);
      host.appendChild(p);
    }
  };
  PP.juice = { burst };

  const target = e => {
    const t = e.target;
    return t && t.closest ? t.closest('button, [role="button"]') : null;
  };
  const quiet = (el, e) => !!(el.closest('[data-no-juice]') || el.closest('.p-studio canvas') ||
    e.target.closest('canvas, input, textarea, select') || el.disabled ||
    el.getAttribute('aria-disabled') === 'true');

  const down = e => {
    const el = target(e);
    if (!el) return;
    el.classList.add('is-pressed');
    const release = () => {
      el.classList.remove('is-pressed');
      el.removeEventListener('pointerup', release);
      el.removeEventListener('pointercancel', release);
      el.removeEventListener('pointerleave', release);
      document.removeEventListener('pointerup', release, true);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', release);
    document.addEventListener('pointerup', release, true);
    if (quiet(el, e)) return;
    burst(e.clientX, e.clientY, 'mix');
    el.classList.remove('juice-pop');
    void el.offsetWidth;
    el.classList.add('juice-pop');
    el.addEventListener('animationend', ev => { if (ev.target === el) el.classList.remove('juice-pop'); }, { once: true });
  };
  document.addEventListener('pointerdown', down, { passive: true });
})();
// END juice.js
