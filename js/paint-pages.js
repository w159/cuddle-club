window.PP = window.PP || {};

/* Coloring pages for Paint Studio: black line pictures with closed areas, made for the fill bucket.
   Each page is an 800 x 800 SVG. No DOM here; test.js checks every page. */
(function () {
  'use strict';

  const L = 'fill="#fff" stroke="#2d2636" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';
  const N = 'fill="none" stroke="#2d2636" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';
  const wrap = body => '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">' +
    '<rect width="800" height="800" fill="#fff"/>' + body + '</svg>';
  const circle = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${L}/>`;
  const rays = (cx, cy, r1, r2, n) => Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    return `<line x1="${(cx + c * r1).toFixed(1)}" y1="${(cy + s * r1).toFixed(1)}" x2="${(cx + c * r2).toFixed(1)}" y2="${(cy + s * r2).toFixed(1)}" ${N}/>`;
  }).join('');
  const cloud = (x, y, s) => `<path d="M${x} ${y}a${30 * s} ${30 * s} 0 0 1 ${40 * s} ${-35 * s}a${40 * s} ${40 * s} 0 0 1 ${75 * s} ${-10 * s}` +
    `a${35 * s} ${35 * s} 0 0 1 ${55 * s} ${30 * s}a${28 * s} ${28 * s} 0 0 1 ${10 * s} ${55 * s}z" ${L}/>`;
  const petals = (cx, cy, d, r, n) => Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2;
    return circle((cx + Math.cos(a) * d).toFixed(1), (cy + Math.sin(a) * d).toFixed(1), r);
  }).join('');

  const flower = (cx, cy, s) => `<path d="M${cx} ${cy + 40 * s}V${cy + 260 * s}" ${N}/>` +
    `<path d="M${cx} ${cy + 170 * s}c${-60 * s} ${-50 * s} ${-110 * s} ${-20 * s} ${-120 * s} ${10 * s}c${50 * s} ${30 * s} ${90 * s} ${20 * s} ${120 * s} ${-10 * s}z" ${L}/>` +
    `<path d="M${cx} ${cy + 130 * s}c${60 * s} ${-50 * s} ${110 * s} ${-20 * s} ${120 * s} ${10 * s}c${-50 * s} ${30 * s} ${-90 * s} ${20 * s} ${-120 * s} ${-10 * s}z" ${L}/>` +
    petals(cx, cy, 58 * s, 40 * s, 6) + circle(cx, cy, 38 * s);

  PP.PAINT_PAGES = [
    { id: 'garden', name: 'Flower garden', emoji: '🌷', svg: () => wrap(
      circle(660, 130, 60) + rays(660, 130, 78, 118, 10) + cloud(90, 170, 1.1) +
      `<path d="M0 640Q200 600 400 640T800 640V800H0z" ${L}/>` +
      flower(220, 330, 1) + flower(540, 380, 0.85) +
      `<path d="M330 600q20 -60 40 0z" ${L}/><path d="M690 610q20 -60 40 0z" ${L}/>`) },
    { id: 'house', name: 'Little house', emoji: '🏡', svg: () => wrap(
      circle(110, 110, 55) + rays(110, 110, 72, 108, 10) +
      `<path d="M0 640H800V800H0z" ${L}/>` +
      `<path d="M470 230h50v110h-50z" ${L}/>` +
      `<path d="M160 380L380 200L600 380z" ${L}/>` +
      `<path d="M200 380h360v260h-360z" ${L}/>` +
      `<path d="M340 500h80v140h-80z" ${L}/>` + circle(400, 575, 7) +
      `<path d="M230 420h80v80h-80z" ${L}/><path d="M270 420v80M230 460h80" ${N}/>` +
      `<path d="M450 420h80v80h-80z" ${L}/><path d="M490 420v80M450 460h80" ${N}/>` +
      `<path d="M670 640V520" ${N}/>` + circle(670, 450, 85) +
      `<path d="M380 640L360 800M420 640L440 800" ${N}/>`) },
    { id: 'fish', name: 'Under the sea', emoji: '🐠', svg: () => wrap(
      `<path d="M0 680Q100 650 200 680T400 680T600 680T800 680V800H0z" ${L}/>` +
      `<path d="M90 680C60 600 130 560 90 480C140 540 90 610 130 680z" ${L}/>` +
      `<path d="M690 680C660 580 740 540 700 440C760 520 700 600 740 680z" ${L}/>` +
      `<path d="M520 360L680 250L660 360L680 470z" ${L}/>` +
      `<ellipse cx="380" cy="360" rx="190" ry="130" ${L}/>` +
      `<path d="M330 236Q400 140 470 250" ${L}/>` +
      `<path d="M360 470Q400 540 450 480" ${L}/>` +
      `<path d="M300 250Q260 360 300 470" ${N}/><path d="M420 240Q380 360 420 480" ${N}/>` +
      circle(260, 330, 30) + `<circle cx="252" cy="326" r="12" fill="#2d2636"/>` +
      `<path d="M215 400q20 18 40 4" ${N}/>` +
      circle(150, 200, 26) + circle(110, 120, 18) + circle(160, 60, 12) + circle(600, 130, 22)) },
    { id: 'butterfly', name: 'Butterfly', emoji: '🦋', svg: () => wrap(
      `<path d="M390 330C300 140 110 120 120 260C130 370 260 400 390 380z" ${L}/>` +
      `<path d="M410 330C500 140 690 120 680 260C670 370 540 400 410 380z" ${L}/>` +
      `<path d="M390 400C270 400 160 470 200 580C240 660 350 600 390 470z" ${L}/>` +
      `<path d="M410 400C530 400 640 470 600 580C560 660 450 600 410 470z" ${L}/>` +
      circle(240, 260, 45) + circle(560, 260, 45) + circle(270, 530, 32) + circle(530, 530, 32) +
      `<ellipse cx="400" cy="420" rx="26" ry="170" ${L}/>` + circle(400, 230, 38) +
      `<path d="M385 198Q350 120 300 110M415 198Q450 120 500 110" ${N}/>` + circle(296, 108, 14) + circle(504, 108, 14) +
      `<circle cx="387" cy="225" r="6" fill="#2d2636"/><circle cx="413" cy="225" r="6" fill="#2d2636"/>`) },
    { id: 'rainbow', name: 'Rainbow', emoji: '🌈', svg: () => wrap(
      [340, 290, 240, 190, 140].map(r => `<path d="M${400 - r} 560A${r} ${r} 0 0 1 ${400 + r} 560H${400 + r - 50}A${r - 50} ${r - 50} 0 0 0 ${400 - r + 50} 560z" ${L}/>`).join('') +
      cloud(20, 610, 1.6) + cloud(560, 610, 1.6) +
      `<path d="M640 120l14 30 32 4-24 22 6 32-28-16-28 16 6-32-24-22 32-4z" ${L}/>` +
      `<path d="M140 110l10 22 24 3-18 16 5 24-21-12-21 12 5-24-18-16 24-3z" ${L}/>`) },
    { id: 'icecream', name: 'Ice cream', emoji: '🍦', svg: () => wrap(
      `<path d="M270 420L400 760L530 420z" ${L}/>` +
      `<path d="M300 500L470 420M330 580L500 500M360 660L475 600M330 420L450 700M400 420L500 600M500 420L520 470M285 450L380 700" ${N}/>` +
      circle(330, 360, 95) + circle(470, 360, 95) + circle(400, 240, 100) +
      circle(400, 120, 34) + `<path d="M400 86Q410 40 450 30" ${N}/>` +
      `<path d="M370 220l10 -20M430 250l14 -14M350 280l-8 -20M450 200l-4 -20M300 340l-14 -10M500 330l12 -14" ${N}/>`) },
  ];

  /* The current pet as a coloring page: light fur, no clothes and a plain pattern, so its outline reads well.
     Returns a standalone square 800 x 800 SVG (the pet is 210 wide, 5 to 215, so it sits centered); Paint Studio draws it over the whole page. */
  PP.petPage = (pet, lineArt) => {
    const light = Object.assign({}, pet, { name: 'pet', fur: '#fff6ec', fur2: '#fff6ec', pattern: 'solid', hat: 'none', face: 'none', neck: 'none', body: 'none' });
    return lineArt(PP.petSVG(light, 'happy'))
      .replace(/<svg\b[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="5 15 220 220">');
  };
})();

// END paint-pages.js
