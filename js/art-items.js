window.PP = window.PP || {};
// Accessories, room themes and decor. Pure code, never touches the DOM. Needs art-pets.js first.

(function () {
  const PP = window.PP;
  const { shade, lum, heart, star } = PP.artKit;

  const item = (id, name, cost) => ({ id, name, cost });
  const none = () => item('none', 'None', 0);
  PP.ITEMS = {
    hat: [none(), item('bow', 'Bow', 0), item('flower', 'Flower', 0), item('party', 'Party Hat', 20), item('beanie', 'Cozy Beanie', 25),
      item('crown', 'Crown', 30), item('bunnyears', 'Bunny Ears', 40), item('witch', 'Witch Hat', 40), item('tiara', 'Tiara', 50),
      item('strawberry', 'Strawberry Hat', 60), item('unicorn', 'Unicorn Horn', 80)],
    face: [none(), item('glasses', 'Glasses', 0), item('freckles', 'Freckles', 15), item('hearts', 'Heart Glasses', 25),
      item('stars', 'Star Glasses', 35), item('butterfly', 'Butterfly Mask', 50)],
    neck: [none(), item('collar', 'Bell Collar', 0), item('bowtie', 'Bow Tie', 15), item('bandana', 'Bandana', 20),
      item('scarf', 'Scarf', 25), item('pearls', 'Pearls', 40), item('lei', 'Flower Lei', 45)],
    body: [none(), item('sweater', 'Sweater', 0), item('tutu', 'Tutu', 30), item('overalls', 'Overalls', 35),
      item('cape', 'Super Cape', 40), item('dress', 'Party Dress', 50), item('wings', 'Fairy Wings', 80)],
  };

  // ---------- drawing helpers ----------
  const GOLD = '#ffd54f', GOLD_LINE = '#e0a800', INK = '#3a2a40';
  const n1 = v => v.toFixed(1);
  const shape = (d, fill, stroke, w = 2.5) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const line = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const dot = (x, y, r, fill, extra = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${fill}" ${extra}/>`;
  const blossom = (x, y, r, fill) => [0, 1, 2, 3, 4].map(i => {
    const a = i * 2 * Math.PI / 5 - Math.PI / 2;
    return dot(x + r * Math.cos(a), y + r * Math.sin(a), n1(r * .85), fill, 'stroke="#fff" stroke-width="1.5"');
  }).join('') + dot(x, y, n1(r * .65), GOLD);
  const bowShape = (x, y, w, h, fill, edge) => shape(`M${x} ${y}L${x - w} ${y - h}Q${x - w - 5} ${y} ${x - w} ${y + h}ZM${x} ${y}L${x + w} ${y - h}Q${x + w + 5} ${y} ${x + w} ${y + h}Z`, fill, edge) + dot(x, y, 5.5, edge);
  // point i of n along the necklace curve that hangs under the chin
  const strand = ({ X, hr, nk }, n, fn) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return fn(u * u * (X - hr * .64) + 2 * u * t * X + t * t * (X + hr * .64), (u * u + t * t) * (nk - 6) + 2 * u * t * (nk + 16), i);
  }).join('');
  const arc = ({ X, hr, nk }, w) => `M${X - hr * w} ${nk - 6}Q${X} ${nk + 15} ${X + hr * w} ${nk - 6}`;
  // the part of the body ellipse below fromY, filled with an outfit color
  const bodyPart = (g, tag, y, height, inner) => {
    const { X, by, bw, bh, id } = g;
    return `<clipPath id="${id}${tag}"><rect x="0" y="${y}" width="210" height="${height}"/></clipPath><g clip-path="url(#${id}${tag})"><ellipse cx="${X}" cy="${by}" rx="${bw + 1}" ry="${bh + 1}" fill="${g.oc}" stroke="${g.ocd}" stroke-width="3"/>${inner}</g>`;
  };
  const hem = (x0, x1, y, dip, n) => Array.from({ length: n }, (_, i) => { const w = (x1 - x0) / n; return `Q${n1(x0 + i * w + w / 2)} ${y + dip} ${n1(x0 + (i + 1) * w)} ${y}`; }).join('');

  // ---------- hats ----------
  const hat = {
    bow: ({ X, hy, hr, oc, ocd }) => bowShape(X - hr * .52, hy - hr * .82, 17, 12, oc, ocd),
    flower: ({ X, hy, hr, oc }) => blossom(X + hr * .52, hy - hr * .8, 10, oc),
    party: ({ X, hy, hr, oc, ocd }) => {
      const y = hy - hr * .86;
      return shape(`M${X - 19} ${y}L${X} ${y - 48}L${X + 19} ${y}Q${X} ${y + 7} ${X - 19} ${y}Z`, oc, ocd) +
        dot(X - 6, y - 10, 3, '#fff') + dot(X + 6, y - 22, 3, '#fff') + dot(X - 2, y - 34, 2.5, '#fff') + dot(X, y - 50, 7, GOLD, `stroke="${GOLD_LINE}" stroke-width="2"`);
    },
    beanie: ({ X, hy, hr, oc, ocd }) => {
      const y = hy - hr * .64, w = hr * .8, brim = `M${X - w} ${y}Q${X} ${y - 12} ${X + w} ${y}`;
      return shape(`M${X - w} ${y}C${X - w} ${y - hr * .85} ${X + w} ${y - hr * .85} ${X + w} ${y}Z`, oc, ocd) +
        line(brim, ocd, 14) + line(brim, shade(oc, .35), 10) + line(brim, oc, 10, 'stroke-dasharray="2 7"') +
        dot(X, y - hr * .7, 9, '#fff', `stroke="${ocd}" stroke-width="2"`);
    },
    crown: ({ X, hy, hr, oc }) => {
      const y = hy - hr * .84, w = hr * .95;
      return shape(`M${X - w / 2} ${y}L${X - w / 2} ${y - 22}L${X - w / 4} ${y - 10}L${X} ${y - 28}L${X + w / 4} ${y - 10}L${X + w / 2} ${y - 22}L${X + w / 2} ${y}Q${X} ${y + 7} ${X - w / 2} ${y}Z`, GOLD, GOLD_LINE) +
        dot(X, y - 8, 4.5, oc) + dot(X - w / 3, y - 5, 3, oc) + dot(X + w / 3, y - 5, 3, oc);
    },
    bunnyears: ({ X, hy, hr, oc }) => {
      const band = `M${X - hr * .82} ${hy - hr * .6}Q${X} ${hy - hr * 1.42} ${X + hr * .82} ${hy - hr * .6}`;
      return [-1, 1].map(s => {
        const x = X + s * hr * .38, y = hy - hr * 1.45, turn = `transform="rotate(${s * 14} ${x} ${hy - hr})"`;
        return `<ellipse cx="${x}" cy="${y}" rx="${hr * .2}" ry="${hr * .5}" fill="#fff" stroke="${oc}" stroke-width="3" ${turn}/><ellipse cx="${x}" cy="${y}" rx="${hr * .09}" ry="${hr * .34}" fill="#ffb3cf" ${turn}/>`;
      }).join('') + line(band, oc, 7);
    },
    witch: ({ X, hy, hr, oc }) => {
      const y = hy - hr * .8;
      return `<ellipse cx="${X}" cy="${y}" rx="${hr}" ry="9" fill="#7a52b8" stroke="#46297a" stroke-width="2.5"/>` +
        shape(`M${X - hr * .52} ${y}Q${X - 6} ${y - 40} ${X + 18} ${y - 58}Q${X + 12} ${y - 30} ${X + hr * .52} ${y}Z`, '#7a52b8', '#46297a') +
        line(`M${X - hr * .46} ${y - 4}Q${X} ${y} ${X + hr * .46} ${y - 4}`, oc, 7) + `<path d="${star(X + 4, y - 24, 8)}" fill="${GOLD}"/>`;
    },
    tiara: ({ X, hy, hr, oc }) => {
      const y = hy - hr * .78, w = hr * .62;
      return shape(`M${X - w} ${y + 6}Q${X - w * .8} ${y - 16} ${X - w * .5} ${y - 6}Q${X - w * .3} ${y - 12} ${X} ${y - 28}Q${X + w * .3} ${y - 12} ${X + w * .5} ${y - 6}Q${X + w * .8} ${y - 16} ${X + w} ${y + 6}Q${X} ${y - 8} ${X - w} ${y + 6}Z`, '#eaf4ff', '#9fb8e0') +
        `<path d="${heart(X, y - 13, 6)}" fill="${oc}"/>` + dot(X - w * .62, y - 4, 3, oc) + dot(X + w * .62, y - 4, 3, oc) + dot(X, y - 30, 3.5, '#fff', 'stroke="#9fb8e0" stroke-width="1.5"');
    },
    strawberry: ({ X, hy, hr }) => {
      const y = hy - hr * .6, w = hr * .84, top = hy - hr * 1.38;
      return shape(`M${X - w} ${y}C${X - w - 3} ${top - 5} ${X + w + 3} ${top - 5} ${X + w} ${y}Q${X} ${y - 15} ${X - w} ${y}Z`, '#ff4f6d', '#c22a4b') +
        [[-.55, -.82], [-.2, -1], [.25, -.9], [.58, -.76], [0, -.74]].map(([dx, dy]) => `<ellipse cx="${X + dx * hr}" cy="${hy + dy * hr}" rx="2" ry="3" fill="#ffe58a"/>`).join('') +
        line(`M${X} ${top + 5}q-1 -10 7 -14`, '#3f9c4f', 5) +
        shape(`M${X} ${top + 1}q-12 -9 -22 1q10 2 12 9q5 -7 10 -4q5 -3 10 4q2 -7 12 -9q-10 -10 -22 -1Z`, '#5cc46a', '#3f9c4f', 2);
    },
    unicorn: ({ X, hy, hr }) => {
      const y = hy - hr * .86;
      return shape(`M${X - 10} ${y}L${X} ${y - 44}L${X + 10} ${y}Q${X} ${y + 5} ${X - 10} ${y}Z`, '#ffe58a', GOLD_LINE) +
        line(`M${X - 8} ${y - 8}L${X + 6} ${y - 14}M${X - 5} ${y - 20}L${X + 4} ${y - 25}M${X - 2} ${y - 31}L${X + 2} ${y - 34}`, '#ff9ecf', 3.5) +
        blossom(X - 15, y + 3, 5.5, '#c9a8ff') + blossom(X + 15, y + 3, 5.5, '#8fe3d6') +
        `<path d="${star(X + 17, y - 34, 6)}" fill="${GOLD}"/>`;
    },
  };

  // ---------- face ----------
  const bridge = ({ X, ex, ey }, R, color, w) => line(`M${X - ex + R} ${ey - 2}Q${X} ${ey - 7} ${X + ex - R} ${ey - 2}`, color, w);
  const face = {
    glasses: g => {
      const { X, ex, ey, er } = g, R = er * 1.55;
      const frame = g.dark ? '#ff9ecf' : INK;
      return `<g fill="#ffffff" fill-opacity=".18" stroke="${frame}" stroke-width="3.5"><circle cx="${X - ex}" cy="${ey}" r="${R}"/><circle cx="${X + ex}" cy="${ey}" r="${R}"/></g>` + bridge(g, R, frame, 3.5);
    },
    freckles: ({ X, hr, ny, fur, species }) => {
      // fox cheeks are always white, so they keep brown freckles
      const fill = lum(fur) < .5 && species !== 'fox' ? '#ffe0c2' : '#a0522d';
      return [-1, 1].map(s => [[.52, -3], [.66, 2], [.5, 6]].map(([dx, dy]) => dot(X + s * hr * dx, ny + dy, 2.2, fill)).join('')).join('');
    },
    hearts: g => {
      const { X, ex, ey, er, oc, ocd } = g, R = er * 1.55;
      return `<g fill="${oc}" fill-opacity=".45" stroke="${ocd}" stroke-width="3" stroke-linejoin="round"><path d="${heart(X - ex, ey, R)}"/><path d="${heart(X + ex, ey, R)}"/></g>` + bridge(g, R * .9, ocd, 3);
    },
    stars: g => {
      const { X, ex, ey, er } = g, R = er * 1.55;
      return `<g fill="${GOLD}" fill-opacity=".45" stroke="${GOLD_LINE}" stroke-width="3" stroke-linejoin="round"><path d="${star(X - ex, ey, R * 1.35)}"/><path d="${star(X + ex, ey, R * 1.35)}"/></g>` + bridge(g, R * .8, GOLD_LINE, 3);
    },
    butterfly: ({ X, ex, ey, er, oc, ocd }) => {
      const R = er * 1.3;
      const wing = s => { const x = n => X + s * n; return `M${X} ${ey - 3}C${x(ex * .5)} ${ey - R * 2.4} ${x(ex + R * 2.1)} ${ey - R * 2.2} ${x(ex + R * 1.6)} ${ey}C${x(ex + R * 2)} ${ey + R * 1.7} ${x(ex * .5)} ${ey + R * 1.7} ${X} ${ey + 4}Z`; };
      const hole = x => `M${x - R} ${ey}a${R} ${R} 0 1 0 ${R * 2} 0a${R} ${R} 0 1 0 ${-R * 2} 0Z`;
      return `<path d="${wing(-1)}${wing(1)}${hole(X - ex)}${hole(X + ex)}" fill="${oc}" fill-opacity=".92" fill-rule="evenodd" stroke="${ocd}" stroke-width="2.5" stroke-linejoin="round"/>` +
        [-1, 1].map(s => line(`M${X} ${ey - 5}q${s * 2} -16 ${s * 11} -20`, ocd, 2) + dot(X + s * 11, ey - 25, 2.8, ocd) +
          dot(X + s * (ex + R * 1.1), ey - R * 1.15, 2.5, '#fff') + dot(X + s * (ex + R * 1.35), ey + R * .75, 1.8, '#fff')).join('');
    },
  };

  // ---------- neck ----------
  const neck = {
    collar: g => {
      const { X, nk, oc, ocd } = g;
      return line(arc(g, .62), ocd, 10) + line(arc(g, .62), oc, 7) + dot(X, nk + 11, 7.5, GOLD, 'stroke="#c99a00" stroke-width="2"') + line(`M${X - 4} ${nk + 11}h8M${X} ${nk + 12}v3`, '#c99a00', 2);
    },
    bowtie: ({ X, nk, oc, ocd }) => bowShape(X, nk + 7, 17, 10, oc, ocd),
    bandana: g => {
      const { X, hr, nk, oc, ocd } = g;
      return shape(`M${X - hr * .66} ${nk - 7}Q${X} ${nk + 8} ${X + hr * .66} ${nk - 7}Q${X + hr * .3} ${nk + 14} ${X} ${nk + 27}Q${X - hr * .3} ${nk + 14} ${X - hr * .66} ${nk - 7}Z`, oc, ocd) +
        dot(X - 10, nk + 7, 2.5, '#fff') + dot(X + 10, nk + 7, 2.5, '#fff') + dot(X, nk + 15, 2.5, '#fff') + dot(X, nk + 5, 2, '#fff');
    },
    scarf: g => {
      const { X, hr, nk, oc, ocd } = g;
      return shape(`M${X + hr * .24} ${nk + 2}l5 31l15 -3l-6 -30Z`, shade(oc, -.12), ocd, 2) + line(`M${X + hr * .24 + 6} ${nk + 34}v5m5 -6v5m5 -6v5`, ocd, 2) +
        line(arc(g, .68), ocd, 16) + line(arc(g, .68), oc, 12) + line(arc(g, .68), '#fff', 3, 'stroke-dasharray="4 8" opacity=".85"');
    },
    pearls: g => strand(g, 9, (x, y) => dot(x, y, 4.3, '#fff', 'stroke="#c9bcd6" stroke-width="1.5"')) +
      `<path d="${heart(g.X, g.nk + 14, 6.5)}" fill="${g.oc}" stroke="${g.ocd}" stroke-width="1.5"/>`,
    lei: g => strand(g, 6, (x, y, i) => blossom(x, y, 5.5, [g.oc, '#ff9ecf', '#8fe3d6'][i % 3])),
  };

  // ---------- body (front), back (behind the pet) and clasp (over the neck) ----------
  const body = {
    sweater: g => {
      const { X, by, bw, bh, oc } = g;
      return bodyPart(g, 's', by - bh - 5, bh * 1.35 + 5, line(`M${X - bw} ${by + bh * .22}H${X + bw}`, shade(oc, .45), 8, 'stroke-dasharray="9 5"')) +
        `<path d="${heart(X, by - bh * .08, 9)}" fill="#fff"/>`;
    },
    tutu: ({ X, by, bw, bh, oc, ocd }) => {
      const x0 = X - bw - 10, x1 = X + bw + 10, y = by + bh * .3;
      const frill = (yy, dip, fill) => shape(`M${x0} ${yy}${hem(x0, x1, yy, dip, 7)}L${X + bw * .8} ${yy - 13}Q${X} ${yy - 6} ${X - bw * .8} ${yy - 13}Z`, fill, ocd, 2);
      return frill(y + 5, 24, shade(oc, .5)) + frill(y, 16, oc) + line(`M${X - bw * .8} ${y - 13}Q${X} ${y - 6} ${X + bw * .8} ${y - 13}`, '#fff', 4);
    },
    overalls: g => {
      const { X, by, bw, bh, oc, ocd } = g, w = bw * .48, top = by - bh * .2, waist = by + bh * .25;
      return [-1, 1].map(s => line(`M${X + s * w * .85} ${top + 4}L${X + s * bw * .78} ${by - bh * .66}`, ocd, 9) + line(`M${X + s * w * .85} ${top + 4}L${X + s * bw * .78} ${by - bh * .66}`, oc, 5)).join('') +
        bodyPart(g, 'o', waist, bh, line(`M${X} ${waist + bh * .35}V${by + bh}`, ocd, 2)) +
        shape(`M${X - w} ${top}H${X + w}L${X + w + 4} ${waist + 2}H${X - w - 4}Z`, oc, ocd) +
        shape(`M${X - 10} ${top + 7}h20v7q-10 8 -20 0Z`, shade(oc, .3), ocd, 1.5) +
        [-1, 1].map(s => dot(X + s * w * .75, top + 5, 4, GOLD, `stroke="${GOLD_LINE}" stroke-width="1.5"`)).join('');
    },
    dress: ({ X, by, bw, bh, oc, ocd }) => {
      const top = by - bh * .62, low = by + bh - 10, x0 = X - bw - 17, x1 = X + bw + 17;
      return shape(`M${X - bw * .62} ${top}Q${X - bw * .7} ${by} ${x0} ${low}${hem(x0, x1, low, 12, 6)}Q${X + bw * .7} ${by} ${X + bw * .62} ${top}Q${X} ${top + 10} ${X - bw * .62} ${top}Z`, oc, ocd) +
        line(`M${X - bw * .66} ${by + bh * .08}Q${X} ${by + bh * .22} ${X + bw * .66} ${by + bh * .08}`, '#fff', 6) +
        bowShape(X + bw * .38, by + bh * .16, 8, 6, shade(oc, .5), ocd) +
        [[-.55, .45], [-.18, .6], [.2, .45], [.6, .55]].map(([dx, dy]) => `<path d="${heart(X + dx * bw, by + dy * bh, 4)}" fill="${shade(oc, .65)}"/>`).join('');
    },
  };
  const back = {
    cape: ({ X, hy, hr, by, bw, bh, oc, ocd }) => shape(`M${X - 28} ${hy + hr * .75}Q${X - bw - 14} ${by - 8} ${X - bw - 24} ${by + bh + 2}Q${X} ${by + bh + 20} ${X + bw + 24} ${by + bh + 2}Q${X + bw + 14} ${by - 8} ${X + 28} ${hy + hr * .75}Z`, shade(oc, -.1), ocd, 3) +
      [-1, 1].map(s => `<path d="${star(X + s * (bw + 9), by + bh * .45, 7)}" fill="${GOLD}"/>`).join(''),
    wings: ({ X, by, bw, bh, oc }) => [-1, 1].map(s => {
      const x = n => X + s * n, y = n => by + bh * n, r = bw * .4;
      return `<g fill="${shade(oc, .6)}" fill-opacity=".85" stroke="${oc}" stroke-width="3" stroke-linejoin="round">` +
        `<path d="M${x(r)} ${y(-.4)}C${x(bw + 8)} ${y(-2.1)} ${x(99)} ${y(-1.8)} ${x(93)} ${y(-.8)}C${x(90)} ${y(-.1)} ${x(bw)} ${y(0)} ${x(r)} ${y(-.2)}Z"/>` +
        `<path d="M${x(r)} ${y(-.1)}C${x(bw + 38)} ${y(-.1)} ${x(bw + 40)} ${y(.9)} ${x(bw + 14)} ${y(.85)}C${x(bw)} ${y(.8)} ${x(bw * .7)} ${y(.4)} ${x(r)} ${y(.1)}Z"/></g>` +
        dot(x(bw + 25), y(-1.05), 4, '#fff') + dot(x(bw + 14), y(-.6), 2.5, '#fff') + dot(x(bw + 22), y(.4), 2.5, '#fff');
    }).join(''),
  };
  const clasp = { cape: ({ X, nk }) => dot(X, nk + 4, 6.5, GOLD, 'stroke="#c99a00" stroke-width="2"') };

  PP.ITEM_ART = { hat, face, neck, body, back, clasp };

  // ---------- rooms and decor ----------
  const room = (id, name, cost, wall, floor) => ({ id, name, cost, wall, floor });
  PP.ROOMS = [
    room('pink', 'Pink Cozy', 0, 'repeating-linear-gradient(90deg,#ffe3ef 0 28px,#ffd3e6 28px 56px)', 'linear-gradient(#e9b98f,#d99f73)'),
    room('ocean', 'Under the Sea', 30, 'linear-gradient(#bdf0ff,#6cc5ee 70%,#4aa8dd)', 'linear-gradient(#ffe9b0,#f2cf83)'),
    room('forest', 'Happy Forest', 40, 'linear-gradient(#d4f4ff 0%,#c8efc0 55%,#8fd391)', 'linear-gradient(#7cc46a,#5aa84f)'),
    room('candy', 'Candy Land', 60, 'repeating-linear-gradient(45deg,#fff0f7 0 22px,#ffd1ec 22px 44px,#d9f6ee 44px 66px)', 'repeating-linear-gradient(90deg,#c98ad6 0 30px,#b676c9 30px 60px)'),
    room('space', 'Starry Space', 80, 'radial-gradient(circle at 20% 25%,#fff 0 2px,transparent 3px),radial-gradient(circle at 70% 15%,#fff 0 1.5px,transparent 2.5px),radial-gradient(circle at 85% 60%,#ffe58a 0 2px,transparent 3px),radial-gradient(circle at 40% 55%,#fff 0 1px,transparent 2px),linear-gradient(#2b2366,#5a47a8)', 'linear-gradient(#b8bde0,#8d93c2)'),
    room('castle', 'Royal Castle', 100, 'repeating-linear-gradient(0deg,transparent 0 30px,#ffffff66 30px 33px),linear-gradient(#e6dcff,#c3b2f2)', 'repeating-linear-gradient(90deg,#d94f70 0 34px,#c23d60 34px 68px)'),
  ];

  const decor = (id, name, emoji, cost, slot) => ({ id, name, emoji, cost, slot });
  PP.DECOR = [
    decor('plant', 'Leafy Plant', '🪴', 10, 'floorL'), decor('teddy', 'Teddy Bear', '🧸', 20, 'floorL'), decor('basket', 'Picnic Basket', '🧺', 30, 'floorL'),
    decor('ball', 'Bouncy Ball', '⚽', 10, 'floorR'), decor('drum', 'Little Drum', '🥁', 25, 'floorR'), decor('bed', 'Comfy Bed', '🛏️', 40, 'floorR'),
    decor('picture', 'Pretty Picture', '🖼️', 15, 'wallL'), decor('clock', 'Tick Tock Clock', '🕰️', 20, 'wallL'), decor('rainbow', 'Rainbow', '🌈', 35, 'wallL'),
    decor('balloon', 'Balloon', '🎈', 10, 'wallR'), decor('ribbon', 'Heart Gift', '💝', 20, 'wallR'), decor('guitar', 'Guitar', '🎸', 45, 'wallR'),
    decor('sun', 'Smiley Sun', '🌞', 15, 'window'), decor('flutterby', 'Butterfly Friend', '🦋', 20, 'window'), decor('moon', 'Sleepy Moon', '🌙', 25, 'window'),
    decor('books', 'Story Books', '📚', 15, 'shelf'), decor('fishbowl', 'Fish Friend', '🐠', 50, 'shelf'), decor('crystal', 'Magic Ball', '🔮', 60, 'shelf'),
  ];
})();
// END art-items.js
