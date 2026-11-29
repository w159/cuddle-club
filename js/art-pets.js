window.PP = window.PP || {};
// Pet drawing: species data, palettes, newPet and petSVG. Pure code, never touches the DOM.
// Accessories live in art-items.js and are looked up in PP.ITEM_ART at render time.

(function () {
  const PP = window.PP;

  // ---------- data ----------
  PP.SPECIES = [
    { id: 'cat', name: 'Kitty', baby: 'Kitten', emoji: '🐱', food: '🐟', foodName: 'fish',
      names: ['Mittens', 'Biscuit', 'Luna', 'Pumpkin', 'Mochi', 'Snowball', 'Willow', 'Ginger', 'Bella', 'Sprinkles'],
      facts: ['A group of cats is called a clowder.', 'Cats use their whiskers to feel if they can fit through a space.',
        'Cats can sleep more than twelve hours a day.', 'Every cat has a one of a kind nose print.', 'Cats can turn their ears toward a sound.'] },
    { id: 'dog', name: 'Doggy', baby: 'Puppy', emoji: '🐶', food: '🦴', foodName: 'bone',
      names: ['Biscuit', 'Waffles', 'Buddy', 'Peanut', 'Rosie', 'Scout', 'Maple', 'Pickles', 'Teddy', 'Daisy'],
      facts: ['Dogs can smell much better than people can.', 'Puppies are born with their eyes closed.',
        'Dogs pant to cool down.', 'Every dog has a one of a kind nose print.', 'Dogs use their tails to show how they feel.'] },
    { id: 'bunny', name: 'Bunny', baby: 'Baby Bunny', emoji: '🐰', food: '🥕', foodName: 'carrot',
      names: ['Clover', 'Marshmallow', 'Hopper', 'Cotton', 'Thumper', 'Juniper', 'Poppy', 'Nibbles', 'Honey', 'Flopsy'],
      facts: ['A happy bunny jumps and twists in the air. That is called a binky!', 'A bunny\'s teeth never stop growing.',
        'Baby bunnies are called kits.', 'Bunnies can point each ear a different way.', 'Bunnies eat lots of hay and grass.'] },
    { id: 'bird', name: 'Birdie', baby: 'Chick', emoji: '🐦', food: '🌾', foodName: 'seeds',
      names: ['Sunny', 'Kiwi', 'Pip', 'Mango', 'Skye', 'Tweety', 'Lemon', 'Peaches', 'Bluebell', 'Chirpy'],
      facts: ['Birds are the only animals alive today that have feathers.', 'Baby birds hatch from eggs.',
        'Some birds, like parrots, can copy words.', 'Hummingbirds can fly backwards.', 'Many bird bones are hollow, which helps them fly.'] },
    { id: 'bear', name: 'Bear', baby: 'Cub', emoji: '🐻', food: '🍯', foodName: 'honey',
      names: ['Honey', 'Bruno', 'Cocoa', 'Maple', 'Toffee', 'Hazel', 'Pudding', 'Acorn', 'Cinnamon', 'Teddy'],
      facts: ['Baby bears are called cubs.', 'Bears have a super sense of smell.', 'Many bears sleep through most of the winter.',
        'Black bears are great tree climbers.', 'A polar bear has black skin under its fur.'] },
    { id: 'fox', name: 'Fox', baby: 'Kit', emoji: '🦊', food: '🫐', foodName: 'berries',
      names: ['Ember', 'Rusty', 'Pepper', 'Saffron', 'Willow', 'Copper', 'Ziggy', 'Maple', 'Flame', 'Nutmeg'],
      facts: ['Baby foxes are called kits.', 'A fox can wrap up in its fluffy tail to stay warm.', 'Foxes have super sharp hearing.',
        'A mother fox is called a vixen.', 'Foxes raise their babies in cozy homes called dens.'] },
  ];

  PP.FUR = ['#f4a259', '#fbf7f2', '#3b3b3b', '#a9a9b5', '#d9a066', '#f6c6d0', '#c9b6f2', '#9fe0d4', '#fff1a8', '#7a5235', '#ffd9bd', '#b5d8fa'];
  PP.EYES = ['#4caf50', '#2196f3', '#ffb300', '#8d6e63', '#9c27b0', '#00bcd4'];
  PP.OUTFIT = ['#ff5c8a', '#a66cff', '#3fa7f5', '#3ccf91', '#ffc93c', '#ff8c42', '#ff9ecf', '#6d7cff'];
  PP.PATTERNS = ['solid', 'stripes', 'spots', 'patches', 'tuxedo'];
  PP.PNAME = { solid: 'Plain', stripes: 'Stripes', spots: 'Spots', patches: 'Patches', tuxedo: 'Tuxedo' };

  const pick = a => a[Math.floor(Math.random() * a.length)];

  PP.newPet = function (speciesId) {
    const sp = PP.SPECIES.find(s => s.id === speciesId) || PP.SPECIES[0];
    const fur = pick(PP.FUR);
    return {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      species: sp.id, name: pick(sp.names), age: pick(['baby', 'grown']),
      fur, fur2: pick(PP.FUR.filter(f => f !== fur)), pattern: pick(PP.PATTERNS), eyes: pick(PP.EYES),
      hat: 'none', face: 'none', neck: 'none', body: 'none', outfit: pick(PP.OUTFIT),
      stats: { food: 80, clean: 80, fun: 80, sleep: 80 }, love: 0, born: Date.now(),
    };
  };

  // ---------- drawing helpers (shared with art-items.js) ----------
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16), f = v => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join('');
  }
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
  function heart(x, y, s) { return `M${x} ${y + s * .9}C${x - s * 1.6} ${y - s * .1} ${x - s * .7} ${y - s * 1.2} ${x} ${y - s * .35}C${x + s * .7} ${y - s * 1.2} ${x + s * 1.6} ${y - s * .1} ${x} ${y + s * .9}Z`; }
  function star(x, y, r) {
    let d = '';
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; d += (i ? 'L' : 'M') + (x + rr * Math.cos(a)).toFixed(1) + ' ' + (y + rr * Math.sin(a)).toFixed(1); }
    return d + 'Z';
  }
  const poly = p => 'M' + p.map(v => v.map(n => n.toFixed(1)).join(' ')).join('L') + 'Z';
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  PP.artKit = { shade, lum, heart, star };

  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  // Saved data is only trusted if it is a plain 6 digit hex color.
  const color = (v, fallback) => /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  const line = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const blob = (d, fill, stroke, w = 3) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const oval = (cx, cy, rx, ry, fill, extra = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
  const both = fn => fn(-1) + fn(1);

  // ---------- coat patterns (clipped to head or body by the caller) ----------
  function pattern(g, part) {
    const { X, hy, hr, by, bw, bh, fur2 } = g, head = part === 'h';
    if (g.pattern === 'stripes') {
      if (head) return line(`M${X} ${hy - hr}V${hy - hr * .55}M${X - 13} ${hy - hr * .95}L${X - 10} ${hy - hr * .6}M${X + 13} ${hy - hr * .95}L${X + 10} ${hy - hr * .6}M${X - hr} ${hy + 4}h${hr * .3}M${X - hr} ${hy + 14}h${hr * .25}M${X + hr} ${hy + 4}h${-hr * .3}M${X + hr} ${hy + 14}h${-hr * .25}`, fur2, 6);
      return [0, 1, 2, 3].map(i => line(`M${X - bw} ${by - bh * .6 + i * bh * .38}q${bw * .35} 6 ${bw * .55} 0M${X + bw} ${by - bh * .6 + i * bh * .38}q${-bw * .35} 6 ${-bw * .55} 0`, fur2, 7)).join('');
    }
    if (g.pattern === 'spots') {
      const dots = head ? [[-.5, -.5, .18], [.55, -.25, .14], [.12, -.8, .12], [-.75, .15, .1]] : [[-.55, -.3, .22], [.5, .1, .24], [-.45, .5, .15], [.65, -.5, .13]];
      return dots.map(([dx, dy, r]) => `<circle cx="${X + dx * (head ? hr : bw)}" cy="${head ? hy + dy * hr : by + dy * bh}" r="${r * (head ? hr : bw)}" fill="${fur2}"/>`).join('');
    }
    if (g.pattern === 'patches') return head
      ? oval(X - hr * .55, hy - hr * .42, hr * .62, hr * .55, fur2)
      : oval(X + bw * .62, by - bh * .1, bw * .52, bh * .7, fur2);
    return '';
  }

  // ---------- tails ----------
  function tail(g) {
    const { X, by, bw, bh, fur, fur2, ln, id } = g, plain = g.pattern === 'solid' || g.pattern === 'tuxedo';
    if (g.species === 'cat') {
      const d = `M${X + bw * .7} ${by + bh * .6}C${X + bw + 38} ${by + bh * .4} ${X + bw + 34} ${by - bh - 10} ${X + bw + 12} ${by - bh - 18}`;
      return line(d, ln, 19) + line(d, fur, 13) + (g.pattern === 'stripes' ? line(d, fur2, 13, 'stroke-dasharray="6 10"') : '');
    }
    if (g.species === 'dog') {
      const d = `M${X + bw * .7} ${by + bh * .35}Q${X + bw + 26} ${by + bh * .25} ${X + bw + 22} ${by - bh * .35}`;
      return line(d, ln, 19) + line(d, fur, 13) + (plain ? '' : `<circle cx="${X + bw + 22}" cy="${by - bh * .35}" r="6.5" fill="${fur2}"/>`);
    }
    if (g.species === 'bunny') {
      const cx = X + bw + 3, cy = by + bh * .42, puffs = [[0, -8, 11], [9, 2, 11], [-1, 9, 11]];
      const c = (extra, fill) => puffs.map(([x, y, r]) => `<circle cx="${cx + x}" cy="${cy + y}" r="${r}" fill="${fill}" ${extra}/>`).join('');
      return c(`stroke="${ln}" stroke-width="5"`, ln) + c('', shade(fur, .6)) + `<circle cx="${cx}" cy="${cy}" r="9" fill="${shade(fur, .6)}"/>`;
    }
    if (g.species === 'bear') return `<circle cx="${X + bw + 2}" cy="${by + bh * .35}" r="13" fill="${plain ? fur : fur2}" stroke="${ln}" stroke-width="3"/>`;
    if (g.species === 'bird') {
      const x = X + bw * .65, y = by + bh * .3;
      return [[44, -26, shade(fur, -.18)], [48, -4, plain ? shade(fur, .2) : fur2], [40, 17, shade(fur, -.1)]]
        .map(([dx, dy, f]) => blob(`M${x} ${y - 8}Q${x + dx * .8} ${y + dy - 14} ${x + dx} ${y + dy}Q${x + dx * .55} ${y + dy + 14} ${x} ${y + 9}Z`, f, ln, 2.5)).join('');
    }
    // fox: big bushy tail with a white tip
    const tx = X + bw + 22, ty = by - bh * 1.15;
    const d = `M${X + bw * .55} ${by + bh * .8}C${X + bw + 56} ${by + bh * .95} ${X + bw + 58} ${by - bh * .65} ${tx} ${ty}C${X + bw + 12} ${by - bh * .45} ${X + bw * .95} ${by - bh * .1} ${X + bw * .55} ${by + bh * .2}Z`;
    const w = by - bh * .45;
    return `<clipPath id="${id}t"><path d="${d}"/></clipPath><path d="${d}" fill="${fur}"/>` +
      `<g clip-path="url(#${id}t)"><path d="M${X} ${ty - 10}H210V${w}l-9 8l-6 -9l-8 10l-7 -9l-9 8L${X} ${w}Z" fill="#fff"/></g>` + line(d, ln, 3);
  }

  // ---------- ears (bird: head tuft) ----------
  function ears(g, mood) {
    const { X, hy, hr, fur, fur2, ln } = g, sad = mood === 'sad';
    if (g.species === 'cat' || g.species === 'fox') {
      const fox = g.species === 'fox';
      return both(s => {
        const p = [[X + s * hr * (fox ? 1 : .92), hy - hr * .2], [X + s * hr * (fox ? .98 : .8) + (sad ? s * 10 : 0), hy - hr * (fox ? 1.55 : 1.22) + (sad ? 12 : 0)], [X + s * hr * (fox ? .08 : .15), hy - hr * .9]];
        const m = [(p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3];
        const q = p.map(([x, y]) => [m[0] + (x - m[0]) * .58, m[1] + (y - m[1]) * .58 + 3]);
        return blob(poly(p), s < 0 && g.pattern === 'patches' ? fur2 : fur, ln) + `<path d="${poly(q)}" fill="${fox ? '#fff3ea' : '#ffb3cf'}"/>` +
          (fox ? blob(poly([mix(p[1], p[0], .34), p[1], mix(p[1], p[2], .34)]), '#4d3344', '#4d3344', 2.5) : '');
      });
    }
    if (g.species === 'bunny') return both(s => {
      const cx = X + s * hr * .44, cy = hy - hr * 1.32, a = s * (sad ? 42 : 11);
      const turn = `transform="rotate(${a} ${cx} ${hy - hr * .7})"`;
      return oval(cx, cy, hr * .27, hr * .76, s < 0 && g.pattern === 'patches' ? fur2 : fur, `stroke="${ln}" stroke-width="3" ${turn}`) + oval(cx, cy, hr * .13, hr * .55, '#ffb3cf', turn);
    });
    if (g.species === 'bear') return both(s => {
      const cx = X + s * hr * .74, cy = hy - hr * .72 + (sad ? 5 : 0);
      return `<circle cx="${cx}" cy="${cy}" r="${hr * .37}" fill="${s < 0 && g.pattern === 'patches' ? fur2 : fur}" stroke="${ln}" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="${hr * .2}" fill="#ffc2b8"/>`;
    });
    if (g.species === 'dog') return both(s => {
      const x = n => X + s * hr * n, y = n => hy + hr * n, low = sad ? .7 : .55;
      return blob(`M${x(.5)} ${y(-.88)}C${x(1.35)} ${y(-1.05)} ${x(1.4)} ${y(low)} ${x(1)} ${y(low)}C${x(.66)} ${y(low)} ${x(.76)} ${y(-.35)} ${x(.5)} ${y(-.88)}Z`,
        s < 0 && (g.pattern === 'patches' || g.pattern === 'spots') ? fur2 : shade(fur, -.2), ln);
    });
    // bird tuft hides under big hats
    if (!['none', 'bow', 'flower'].includes(g.hat)) return '';
    const y = hy - hr + 4;
    return [[-13, -18], [0, -27], [14, -17]].map(([dx, dy]) => blob(`M${X - 6} ${y}Q${X + dx - 9} ${y + dy * .6} ${X + dx} ${y + dy}Q${X + dx + 9} ${y + dy * .5} ${X + 6} ${y}Z`, fur, ln, 2.5)).join('');
  }

  // ---------- paws, wings, feet ----------
  function limbs(g, mood) {
    const { X, by, bw, bh, fur, ln } = g, base = by + bh;
    if (g.species === 'bird') {
      const up = mood === 'joy' ? 48 : mood === 'sad' ? 6 : 18;
      return both(s => {
        const cx = X + s * bw * .9, cy = by - bh * .02;
        return oval(cx, cy, bw * .27, bh * .6, shade(fur, -.12), `stroke="${ln}" stroke-width="3" transform="rotate(${-s * up} ${cx} ${cy - bh * .45})"`);
      }) + both(s => line(`M${X + s * bw * .35} ${base - 3}v5m0 0l-9 4m9 -4v6m0 -6l9 4`, '#f08a24', 4.5));
    }
    const paw = g.pattern === 'tuxedo' ? '#ffffff' : g.species === 'fox' ? '#5d4050' : fur;
    const wide = g.species === 'bunny' ? 17 : g.species === 'bear' ? 15 : 13;
    return both(s => {
      const x = X + s * bw * .4;
      return oval(x, base - 4, wide, 9.5, paw, `stroke="${ln}" stroke-width="2.5"`) + (g.species === 'bear'
        ? oval(x, base - 2, 6, 4, '#ffc2b8')
        : line(`M${x - 4} ${base}v-4M${x + 4} ${base}v-4`, ln, 1.5));
    });
  }

  // ---------- face ----------
  function markings(g) {
    const { X, hy, hr } = g;
    let s = '';
    if (g.species === 'fox') s += both(d => oval(X + d * hr * .64, hy + hr * .56, hr * .6, hr * .42, '#fffaf5')) + oval(X, hy + hr * .62, hr * .45, hr * .4, '#fffaf5');
    if (g.pattern === 'tuxedo') s += oval(X, hy + hr * .5, hr * .55, hr * .4, '#fff') + blob(`M${X - 7} ${hy + hr * .35}L${X} ${hy - hr * .5}L${X + 7} ${hy + hr * .35}Z`, '#fff', '#fff', 2);
    return s;
  }

  function eyes(g, mood) {
    const { X, ex, ey, er, ink, browColor } = g;
    if (mood === 'sleep' || mood === 'joy') {
      const dir = mood === 'joy' ? -1 : 1;
      // dark coats need a pale halo so closed eyes stay visible
      const d = both(s => `M${X + s * ex - er} ${ey}Q${X + s * ex} ${ey + dir * er * 1.15} ${X + s * ex + er} ${ey}`);
      return (g.dark ? line(d, '#fff', 7, 'opacity=".75"') : '') + line(d, ink, 4);
    }
    let out = '<g class="eyes">' + both(s => {
      if (mood === 'silly' && s > 0) return ''; // this eye is winking
      const x = X + s * ex;
      return `<circle cx="${x}" cy="${ey}" r="${er}" fill="${g.eyes}" stroke="${ink}" stroke-width="2.5"/>${oval(x, ey + 1, er * .52, er * .74, '#1d1420')}<circle cx="${x - er * .35}" cy="${ey - er * .38}" r="${er * .34}" fill="#fff"/><circle cx="${x + er * .36}" cy="${ey + er * .38}" r="${er * .16}" fill="#fff"/>`;
    }) + '</g>';
    if (mood === 'silly') {
      const wink = `M${X + ex - er} ${ey}Q${X + ex} ${ey - er * 1.15} ${X + ex + er} ${ey}`;
      out += (g.dark ? line(wink, '#fff', 7, 'opacity=".75"') : '') + line(wink, ink, 4);
    }
    if (mood === 'sad') {
      out += both(s => line(`M${X + s * (ex + er)} ${ey - er * 1.35}L${X + s * (ex - er * .6)} ${ey - er * 1.95}`, browColor, 3.5));
      const x = X - ex - er * .7, y = ey + er * .8;
      out += blob(`M${x} ${y}q-8 11 0 14q8 -3 0 -14Z`, '#9bdcff', '#4fb3e8', 1.5);
    }
    return out;
  }

  function muzzle(g, mood) {
    const { X, hr, ny, ink, fur, ln } = g, open = mood === 'joy' || mood === 'eat';
    const silly = mood === 'silly';
    const tongue = y => blob(`M${X - 6} ${y}q-2 18 6 18q8 0 6 -18Z`, '#ff8fab', '#d95f82', 1.8) + line(`M${X} ${y + 2}v9`, '#d95f82', 1.5);
    if (g.species === 'bird') {
      const o = '#ffa62b', os = '#d9731a';
      if (open || silly) return blob(`M${X - 9} ${ny + 4}Q${X} ${ny + 25} ${X + 9} ${ny + 4}Z`, '#ff8a3d', os, 2) + oval(X, ny + 10, 4, 3, '#ff6f91') + blob(`M${X - 13} ${ny + 2}Q${X} ${ny - 14} ${X + 13} ${ny + 2}Q${X} ${ny + 8} ${X - 13} ${ny + 2}Z`, o, os, 2) + (silly ? tongue(ny + 13) : '');
      const droop = mood === 'sad' ? -5 : 0;
      return blob(`M${X - 12} ${ny + 2}Q${X} ${ny - 11} ${X + 12} ${ny + 2}Q${X} ${ny + 18 + droop} ${X - 12} ${ny + 2}Z`, o, os, 2) + line(`M${X - 10} ${ny + 3}Q${X} ${ny + 7 + droop} ${X + 10} ${ny + 3}`, os, 1.8);
    }
    let s = '';
    if (g.species === 'dog' || g.species === 'bear') s += oval(X, ny + 7, hr * .48, hr * .36, g.pattern === 'tuxedo' ? '#fff' : shade(fur, .55));
    if (g.species === 'bunny') s += both(d => oval(X + d * 8, ny + 8, 11, 9, shade(fur, .6)));
    // only a dark cat without a white tuxedo muzzle needs a pale mouth
    const lip = g.dark && g.species === 'cat' && g.pattern !== 'tuxedo' ? '#ffe3ee' : ink;
    if (silly) {
      s += blob(`M${X - 12} ${ny + 8}Q${X} ${ny + 23} ${X + 12} ${ny + 8}Z`, '#a8365e', ink, 2.5) + tongue(ny + 13);
    } else if (open) {
      const big = mood === 'joy';
      s += big ? blob(`M${X - 10} ${ny + 6}Q${X} ${ny + 29} ${X + 10} ${ny + 6}Z`, '#a8365e', ink, 2.5) + oval(X, ny + 14, 5, 3.2, '#ff8fab')
        : oval(X, ny + 13, 7, 8, '#a8365e', `stroke="${ink}" stroke-width="2.5"`) + oval(X, ny + 17, 4, 2.8, '#ff8fab') +
          `<g fill="#e8a24c"><circle cx="${X - 17}" cy="${ny + 17}" r="2.5"/><circle cx="${X + 18}" cy="${ny + 13}" r="2"/><circle cx="${X + 13}" cy="${ny + 22}" r="1.6"/></g>`;
    } else if (mood === 'sad') {
      s += line(`M${X - 7} ${ny + 15}Q${X} ${ny + 8} ${X + 7} ${ny + 15}`, lip, 2.5);
    } else {
      if (g.species === 'dog' && mood === 'happy') s += blob(`M${X - 5} ${ny + 10}q0 13 5 13q5 0 5 -13Z`, '#ff8fab', '#d95f82', 1.8);
      s += line(`M${X} ${ny + 5}q-3 7 -10 4M${X} ${ny + 5}q3 7 10 4`, lip, 2.5);
    }
    if (g.species === 'bunny' && mood !== 'eat' && !silly) s += `<g fill="#fff" stroke="${ln}" stroke-width="1.4"><rect x="${X - 5}" y="${ny + 9}" width="5" height="8" rx="1.5"/><rect x="${X}" y="${ny + 9}" width="5" height="8" rx="1.5"/></g>`;
    if (g.species === 'dog' || g.species === 'bear') s += oval(X, ny + 1, hr * .17, hr * .125, '#3a2a40') + oval(X - 3, ny - 1, 2.5, 1.6, '#fff');
    else if (g.species === 'fox') s += blob(`M${X - 6} ${ny - 1}Q${X} ${ny - 4} ${X + 6} ${ny - 1}Q${X + 3} ${ny + 6} ${X} ${ny + 6}Q${X - 3} ${ny + 6} ${X - 6} ${ny - 1}Z`, '#3a2a40', '#3a2a40', 1);
    else if (g.species === 'bunny') s += `<path d="${heart(X, ny + 1, 5.5)}" fill="#ff7fa8"/>`;
    else s += blob(`M${X - 5} ${ny}L${X + 5} ${ny}L${X} ${ny + 5}Z`, '#ff8fb1', '#d46b8c', 1.5);
    if (g.species === 'cat' || g.species === 'bunny') s += `<g opacity=".7">${both(d => line([-5, 1, 7].map(k => `M${X + d * hr * .4} ${ny + 4 + k * .3}L${X + d * hr * 1.16} ${ny + k}`).join(''), g.browColor, 1.8))}</g>`;
    return s;
  }

  // ---------- the whole pet ----------
  let uid = 0;
  PP.petSVG = function (pet, mood) {
    mood = mood || (PP.moodOf ? PP.moodOf(pet) : 'happy');
    const sp = PP.SPECIES.find(s => s.id === pet.species) || PP.SPECIES[0];
    const baby = pet.age === 'baby', X = 100;
    const hy = baby ? 101 : 90, hr = baby ? 46 : 42, by = baby ? 168 : 160, bw = baby ? 42 : 52, bh = baby ? 34 : 42;
    const fur = color(pet.fur, PP.FUR[0]), oc = color(pet.outfit, PP.OUTFIT[0]), dark = lum(fur) < .42;
    const ln = shade(fur, -.45), ny = hy + hr * .3;
    const g = {
      X, hy, hr, by, bw, bh, ny, nk: hy + hr * .92, ex: hr * .41, ey: hy + hr * .04, er: baby ? hr * .22 : hr * .185,
      id: 'pp' + (uid++), species: sp.id, pattern: pet.pattern, hat: pet.hat, fur, fur2: color(pet.fur2, '#ffffff'),
      eyes: color(pet.eyes, PP.EYES[0]), oc, ocd: shade(oc, -.35), ln, dark, ink: '#3a2a40', browColor: dark ? '#e8e0ee' : ln,
    };
    const art = PP.ITEM_ART || {};
    // own-property lookup so a bad saved id such as "constructor" draws nothing
    const wear = (slot, itemId) => art[slot] && Object.prototype.hasOwnProperty.call(art[slot], itemId) ? art[slot][itemId](g) : '';
    const tux = g.pattern === 'tuxedo';
    const body = `cx="${X}" cy="${by}" rx="${bw}" ry="${bh}"`, head = `cx="${X}" cy="${hy}" r="${hr}"`;
    const earArt = `<g class="ears">${ears(g, mood)}</g>`;
    const frontEars = g.species === 'dog';
    const sparkle = mood === 'joy' ? `<g fill="#ffd54f" stroke="#f0a500" stroke-width="1.2"><path d="${star(24, hy - 24, 9)}"/><path d="${star(180, hy - 40, 7)}"/><path d="${star(18, hy + 34, 5)}"/></g>` : '';
    const snore = mood === 'sleep' ? `<circle cx="${X + 15}" cy="${ny + 7}" r="8" fill="#cdeeff" fill-opacity=".75" stroke="#7cc8ee" stroke-width="1.5"/><circle cx="${X + 12}" cy="${ny + 4}" r="2" fill="#fff"/>` : '';

    return `<svg viewBox="0 -30 210 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(pet.name)} the ${(baby ? sp.baby : sp.name).toLowerCase()}">
<defs><clipPath id="${g.id}b"><ellipse ${body}/></clipPath><clipPath id="${g.id}h"><circle ${head}/></clipPath></defs>
${oval(X, by + bh + 3, bw + 22, 6, '#5a3d6b', 'opacity=".12"')}
<g class="breathe"><g class="tail">${tail(g)}</g>${wear('back', pet.body)}
${frontEars ? '' : earArt}
<ellipse ${body} fill="${fur}"/>
<g clip-path="url(#${g.id}b)">${pattern(g, 'b')}${oval(X, by + bh * .2, bw * .52, bh * .66, tux ? '#fff' : shade(fur, .5), 'opacity=".9"')}</g>
<ellipse ${body} fill="none" stroke="${ln}" stroke-width="3"/>
${wear('body', pet.body)}${limbs(g, mood)}
<circle ${head} fill="${fur}"/>
<g clip-path="url(#${g.id}h)">${pattern(g, 'h')}${markings(g)}</g>
<circle ${head} fill="none" stroke="${ln}" stroke-width="3"/>
${frontEars ? earArt : ''}
${both(s => oval(X + s * hr * .64, ny + 3, hr * (mood === 'eat' ? .19 : .15), hr * .11, '#ff6f9f', 'opacity=".45"'))}
${eyes(g, mood)}${muzzle(g, mood)}${snore}
${wear('face', pet.face)}${wear('neck', pet.neck)}${wear('clasp', pet.body)}${wear('hat', pet.hat)}
</g>${sparkle}</svg>`;
  };
})();
// END art-pets.js
