// Coloring pages: black line pictures with closed areas, made for the bucket. Each is an 800 x 800 drawing.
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
  `a${35 * s} ${35 * s} 0 0 1 ${55 * s} ${30 * s}a${24 * s} ${24 * s} 0 0 1 ${6 * s} ${15 * s}z" ${L}/>`;
const petals = (cx, cy, d, r, n) => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2;
  return circle((cx + Math.cos(a) * d).toFixed(1), (cy + Math.sin(a) * d).toFixed(1), r);
}).join('');

const flower = (cx, cy, s) => `<path d="M${cx} ${cy + 40 * s}V${cy + 260 * s}" ${N}/>` +
  `<path d="M${cx} ${cy + 170 * s}c${-60 * s} ${-50 * s} ${-110 * s} ${-20 * s} ${-120 * s} ${10 * s}c${50 * s} ${30 * s} ${90 * s} ${20 * s} ${120 * s} ${-10 * s}z" ${L}/>` +
  `<path d="M${cx} ${cy + 130 * s}c${60 * s} ${-50 * s} ${110 * s} ${-20 * s} ${120 * s} ${10 * s}c${-50 * s} ${30 * s} ${-90 * s} ${20 * s} ${-120 * s} ${-10 * s}z" ${L}/>` +
  petals(cx, cy, 58 * s, 40 * s, 6) + circle(cx, cy, 38 * s);

const P = d => `<path d="${d}" ${L}/>`, N1 = d => `<path d="${d}" ${N}/>`;
const star = (x, y, r) => P('M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('L') + 'z');
const flowerS = (x, y) => N1(`M${x} ${y}V${y + 90}`) + petals(x, y, 24, 18, 6) + circle(x, y, 15);

export const PAGES = [
  { id: 'garden', name: 'Flower garden', svg: () => wrap(
    circle(660, 130, 60) + rays(660, 130, 78, 118, 10) + cloud(90, 170, 1.1) +
    `<path d="M0 640Q200 600 400 640T800 640V800H0z" ${L}/>` +
    flower(220, 330, 1) + flower(540, 380, 0.85) +
    `<path d="M330 600q20 -60 40 0z" ${L}/><path d="M690 610q20 -60 40 0z" ${L}/>`) },
  { id: 'house', name: 'Little house', svg: () => wrap(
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
  { id: 'fish', name: 'Under the sea', svg: () => wrap(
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
  { id: 'butterfly', name: 'Butterfly', svg: () => wrap(
    `<path d="M390 330C300 140 110 120 120 260C130 370 260 400 390 380z" ${L}/>` +
    `<path d="M410 330C500 140 690 120 680 260C670 370 540 400 410 380z" ${L}/>` +
    `<path d="M390 400C270 400 160 470 200 580C240 660 350 600 390 470z" ${L}/>` +
    `<path d="M410 400C530 400 640 470 600 580C560 660 450 600 410 470z" ${L}/>` +
    circle(240, 260, 45) + circle(560, 260, 45) + circle(270, 530, 32) + circle(530, 530, 32) +
    `<ellipse cx="400" cy="420" rx="26" ry="170" ${L}/>` + circle(400, 230, 38) +
    `<path d="M385 198Q350 120 300 110M415 198Q450 120 500 110" ${N}/>` + circle(296, 108, 14) + circle(504, 108, 14) +
    `<circle cx="387" cy="225" r="6" fill="#2d2636"/><circle cx="413" cy="225" r="6" fill="#2d2636"/>`) },
  { id: 'rainbow', name: 'Rainbow', svg: () => wrap(
    [340, 290, 240, 190, 140].map(r => `<path d="M${400 - r} 560A${r} ${r} 0 0 1 ${400 + r} 560H${400 + r - 50}A${r - 50} ${r - 50} 0 0 0 ${400 - r + 50} 560z" ${L}/>`).join('') +
    cloud(20, 610, 1.6) + cloud(560, 610, 1.6) +
    `<path d="M640 120l14 30 32 4-24 22 6 32-28-16-28 16 6-32-24-22 32-4z" ${L}/>` +
    `<path d="M140 110l10 22 24 3-18 16 5 24-21-12-21 12 5-24-18-16 24-3z" ${L}/>`) },
  { id: 'icecream', name: 'Ice cream', svg: () => wrap(
    `<path d="M270 420L400 760L530 420z" ${L}/>` +
    `<path d="M301 500L522 440M335 590L488 530M369 680L454 620M499 500L278 440M465 590L312 530M431 680L346 620" ${N}/>` +
    circle(330, 360, 95) + circle(470, 360, 95) + circle(400, 240, 100) +
    circle(400, 120, 34) + `<path d="M400 86Q410 40 450 30" ${N}/>` +
    `<path d="M370 220l10 -20M430 250l14 -14M350 280l-8 -20M450 200l-4 -20M300 340l-14 -10M500 330l12 -14" ${N}/>`) },
  { id: 'lighthouse', name: 'Lighthouse', svg: () => wrap(
    P('M0 600Q200 560 400 600T800 600V800H0z') + cloud(60, 160, 1) + cloud(560, 230, 0.9) + P('M250 640Q400 560 560 640Q600 700 540 720H260Q200 700 250 640z') +
    P('M330 630L355 260H445L470 630z') + P('M349 350H451L456 420H344z') + P('M339 490H461L466 560H334z') + P('M335 225H465V262H335z') + P('M360 150H440V225H360z') + P('M345 150Q400 60 455 150z') + circle(400, 60, 12) + P('M378 630V580Q400 550 422 580V630z') +
    P('M440 165L640 110V260L440 210z') + P('M360 165L160 110V260L360 210z') + star(120, 420, 34) + star(680, 430, 40) + star(640, 70, 24) + star(200, 60, 22)) },
  { id: 'clubhouse', name: 'Mushroom clubhouse', svg: () => wrap(
    P('M0 620Q200 580 400 610T800 620V800H0z') + P('M270 400Q260 560 230 660H570Q540 560 530 400z') + P('M110 420Q130 150 400 140Q670 150 690 420Q400 470 110 420z') + circle(260, 300, 42) + circle(420, 230, 50) + circle(570, 330, 44) + circle(400, 370, 30) +
    P('M345 660V540Q400 470 455 540V660z') + circle(435, 600, 8) + circle(290, 500, 32) + circle(510, 500, 32) + N1('M290 468v64M258 500h64M510 468v64M478 500h64') + P('M330 660H470L520 800H280z') + flowerS(110, 640) + flowerS(690, 650) + cloud(40, 130, 0.8)) },
  { id: 'rocket', name: 'Space rocket', svg: () => wrap(
    P('M400 70Q520 190 510 400L500 540H300L290 400Q280 190 400 70z') + P('M330 170Q400 200 470 170Q440 105 400 70Q360 105 330 170z') + circle(400, 300, 66) + circle(400, 300, 42) + P('M293 420Q190 480 190 640L300 560z') + P('M507 420Q610 480 610 640L500 560z') + P('M330 540H470V585H330z') + P('M340 585Q320 680 400 760Q480 680 460 585z') + P('M372 585Q365 640 400 690Q435 640 428 585z') +
    circle(140, 190, 70) + N1('M50 215Q140 250 232 160') + star(650, 140, 40) + star(90, 420, 28) + star(700, 380, 30) + star(660, 700, 34) + star(120, 720, 24) + circle(660, 260, 18)) },
  { id: 'dino', name: 'Dinosaur', svg: () => wrap(
    P('M0 660Q250 620 420 650T800 640V800H0z') + P('M150 560Q60 540 40 420Q110 500 190 460Q250 330 400 330Q470 330 500 280V190Q500 110 590 110H650Q720 120 720 180Q720 230 650 236H600V300Q610 470 540 540V660H460V580H330V660H250V560Q200 580 150 560z') + P('M240 380L230 300L300 345z') + P('M305 345L310 260L375 330z') + P('M380 330L400 245L450 325z') + P('M455 320L460 235L500 260V290z') + `<circle cx="600" cy="165" r="10" fill="#2d2636"/>` + N1('M640 200Q670 215 700 196') + P('M520 400Q560 420 545 455Q515 460 505 435z') + circle(350, 420, 24) + circle(420, 480, 18) + circle(290, 480, 16) + P('M690 640Q650 540 700 470Q750 540 720 640z') + N1('M702 500V640') + cloud(100, 170, 0.9)) },
  { id: 'castle', name: 'Castle', svg: () => wrap(
    P('M0 650H800V800H0z') + P('M250 650V340H550V650z') + P('M250 340V300H290V320H330V300H370V320H430V300H470V320H510V300H550V340z') + P('M130 650V260H250V650z') + P('M550 650V260H670V650z') + P('M115 260L190 110L265 260z') + P('M535 260L610 110L685 260z') + P('M190 110V50L250 70L190 90z') + P('M610 110V50L670 70L610 90z') + P('M350 650V530Q400 450 450 530V650z') + N1('M400 490V650') + P('M165 400V340Q190 310 215 340V400z') + P('M585 400V340Q610 310 635 340V400z') + circle(400, 410, 34) + P('M330 650H470L540 800H260z') + cloud(330, 170, 0.7)) },
  { id: 'robot', name: 'Robot friend', svg: () => wrap(
    P('M250 190Q250 150 290 150H510Q550 150 550 190V350Q550 390 510 390H290Q250 390 250 350z') + N1('M400 150V90') + circle(400, 70, 24) + circle(330, 260, 40) + circle(470, 260, 40) + circle(330, 260, 16) + circle(470, 260, 16) + P('M330 330H470V360H330z') + N1('M365 330V360M400 330V360M435 330V360') + P('M225 230H250V310H225z') + P('M550 230H575V310H550z') + P('M365 390H435V425H365z') + P('M230 425H570V640H230z') + P('M290 470H510V560H290z') + circle(330, 515, 22) + circle(400, 515, 22) + circle(470, 515, 22) + P('M230 450H170V590H230z') + P('M570 450H630V590H570z') + circle(195, 625, 38) + circle(605, 625, 38) + P('M280 640H350V710H280z') + P('M450 640H520V710H450z') + P('M250 710H370V760H250z') + P('M430 710H550V760H430z')) },
  { id: 'ship', name: 'Pirate ship', svg: () => wrap(
    P('M0 620Q100 580 200 620T400 620T600 620T800 620V800H0z') + P('M150 500H650Q640 620 560 660H240Q160 620 150 500z') + N1('M170 555H632') + P('M150 500L120 430H230V500z') + P('M390 130H410V500H390z') + P('M250 170Q400 210 550 170Q570 260 550 340Q400 380 250 340Q230 260 250 170z') + P('M390 130V70L490 95L390 120z') + circle(400, 265, 46) + `<circle cx="384" cy="258" r="9" fill="#2d2636"/><circle cx="416" cy="258" r="9" fill="#2d2636"/>` + N1('M380 288Q400 302 420 288') + circle(300, 580, 20) + circle(400, 580, 20) + circle(500, 580, 20) + cloud(40, 160, 0.8) + circle(680, 120, 50) + rays(680, 120, 66, 98, 10)) },
  { id: 'car', name: 'Racing car', svg: () => wrap(
    P('M0 600H800V800H0z') + P('M0 680H120V710H0zM220 680H360V710H220zM460 680H600V710H460zM700 680H800V710H700z') + P('M70 540Q60 440 170 420L280 410Q340 300 470 300Q570 310 600 410Q720 420 740 480V560H70z') + P('M310 410Q360 335 440 330V410z') + P('M465 330Q540 335 565 410H465z') + P('M70 420L40 350H150L170 420z') + circle(220, 560, 74) + circle(220, 560, 36) + circle(590, 560, 74) + circle(590, 560, 36) + circle(410, 490, 40) + P('M700 470H742V505H700z') + cloud(80, 200, 1) + cloud(520, 180, 0.8)) },
  { id: 'cupcake', name: 'Birthday cupcake', svg: () => wrap(
    P('M230 470L280 740H520L570 470z') + N1('M300 470L330 740M365 470L375 740M435 470L425 740M500 470L470 740') + P('M190 470Q150 380 250 360Q230 270 330 260Q340 180 400 170Q460 180 470 260Q570 270 550 360Q650 380 610 470z') + N1('M250 360Q400 410 550 360M330 260Q400 290 470 260') + P('M385 80H415V172H385z') + P('M400 20Q430 55 400 80Q370 55 400 20z') + circle(290, 420, 14) + circle(400, 430, 14) + circle(510, 415, 14) + circle(340, 320, 13) + circle(460, 325, 13) + circle(400, 220, 13) + star(110, 160, 38) + star(690, 160, 38) + star(100, 620, 30) + star(700, 620, 30)) },
  { id: 'magic', name: 'Magic pattern', svg: () => wrap(
    circle(400, 400, 370) + petals(400, 400, 285, 78, 12) + circle(400, 400, 235) + Array.from({ length: 12 }, (_, i) => `<path d="M400 400Q352 260 400 172Q448 260 400 400z" transform="rotate(${i * 30} 400 400)" ${L}/>`).join('') + petals(400, 400, 285, 34, 12) + circle(400, 400, 92) + petals(400, 400, 52, 28, 6) + circle(400, 400, 30)) },
];

// The pet you play as, drawn as a coloring page.
export function petPage(sp) {
  const ears = { cat: P('M235 260L225 90L360 185z') + P('M565 260L575 90L440 185z') + P('M258 215L254 140L315 185z') + P('M542 215L546 140L485 185z'), fox: P('M225 270L195 70L365 185z') + P('M575 270L605 70L435 185z') + P('M250 215L232 130L305 180z') + P('M550 215L568 130L495 180z'), dog: P('M260 200Q120 190 140 400Q200 430 245 330z') + P('M540 200Q680 190 660 400Q600 430 555 330z'), bunny: P('M300 210Q220 20 290 15Q370 20 370 190z') + P('M500 210Q580 20 510 15Q430 20 430 190z') + P('M318 180Q275 60 300 55Q340 60 345 178z') + P('M482 180Q525 60 500 55Q460 60 455 178z'), bear: circle(255, 185, 62) + circle(545, 185, 62) + circle(255, 185, 32) + circle(545, 185, 32), bird: P('M370 160Q340 70 400 90Q420 50 440 95Q480 85 440 165z') }[sp] || '';
  const tail = { bird: '', bunny: circle(560, 690, 44), bear: circle(560, 690, 34) }[sp] ?? P('M535 700Q680 700 650 540Q720 620 690 720Q640 790 520 760z');
  const nose = sp === 'bird' ? P('M365 345H435L400 400z') : P('M378 345H422L400 370z') + N1('M400 370V390M400 390Q370 415 345 392M400 390Q430 415 455 392');
  const more = { cat: N1('M225 350L130 335M225 375L130 385M575 350L670 335M575 375L670 385'), fox: P('M212 330Q290 330 345 385Q310 450 262 442Q215 400 212 330z') + P('M588 330Q510 330 455 385Q490 450 538 442Q585 400 588 330z') }[sp] || '';
  return wrap(tail + P('M290 440Q230 600 270 740H530Q570 600 510 440z') + `<ellipse cx="400" cy="610" rx="80" ry="105" ${L}/>` + ears + `<ellipse cx="400" cy="315" rx="195" ry="160" ${L}/>` + more + circle(320, 310, 34) + circle(480, 310, 34) + `<circle cx="324" cy="312" r="18" fill="#2d2636"/><circle cx="476" cy="312" r="18" fill="#2d2636"/>` + nose + circle(258, 380, 20) + circle(542, 380, 20) + P(sp === 'bird' ? 'M280 480Q180 520 190 640Q270 640 290 560z' : 'M285 480Q200 530 215 600Q260 620 290 560z') + P(sp === 'bird' ? 'M520 480Q620 520 610 640Q530 640 510 560z' : 'M515 480Q600 530 585 600Q540 620 510 560z') + `<ellipse cx="335" cy="745" rx="58" ry="30" ${L}/><ellipse cx="465" cy="745" rx="58" ry="30" ${L}/>`);
}
