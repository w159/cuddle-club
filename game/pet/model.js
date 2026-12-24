// The 3D pets: six species built from soft shapes, coloured by a procedural coat shader.
import { furOn, hairMap, HAIR } from './fur.js';
import { THREE, U, G, NOISE, Builder, col, shade, lum, mesh, mat, clamp, onIsle } from '../gfx/core.js';

export const SPECIES = ['cat', 'dog', 'bunny', 'bird', 'bear', 'fox'];
const PAT = { solid: 0, stripes: 1, spots: 2, patches: 3, tuxedo: 4 };
const KIND = { head: 0, body: 1, limb: 2, tail: 3, ear: 4 };
export const HEAD = { y: 1.06, r: [0.56, 0.485, 0.5] };
export const BODY = { y: 0.47, r: [0.335, 0.37, 0.3] };

const hex = (v, f) => /^#[0-9a-f]{6}$/i.test(v) ? v : f;

// ---------- coat ----------
const COAT_FRAG = /* glsl */`
uniform vec3 uFur, uFur2, uLight, uTip; uniform int uPat, uKind, uSp; varying vec3 vO;
${NOISE}
float aa( float d ) { float w = fwidth( d ) * 0.9 + 0.0015; return 1.0 - smoothstep( -w, w, d ); } // 1 inside (d < 0)
float ell( vec3 p, vec3 c, vec3 r ) { vec3 q = ( p - c ) / r; return length( q ) - 1.0; }
vec3 coat( vec3 p ) {
  vec3 c = uFur;
  float wob = ( vnoise( p.xy * 4.0 + p.z * 3.0 ) - 0.5 ) * 0.09;
  if ( uKind == 0 ) {
    if ( uPat == 1 ) {
      float w = 0.10 * smoothstep( 0.30, 0.80, p.y );
      float d = min( abs( p.x ) - w, abs( abs( p.x ) - 0.30 ) - w * 0.85 );
      c = mix( c, uFur2, aa( max( d + wob * 0.3, 0.34 - p.y ) ) * step( -0.75, p.z ) );
      float s = min( abs( p.y - 0.02 ) , abs( p.y + 0.24 ) ) - 0.065 * smoothstep( 0.62, 0.95, abs( p.x ) );
      c = mix( c, uFur2, aa( max( s + wob * 0.3, 0.70 - abs( p.x ) ) ) );
      if ( p.z < -0.35 ) c = mix( c, uFur2, aa( abs( fract( p.y * 2.1 + 0.3 ) - 0.5 ) - 0.16 + wob ) * smoothstep( -0.35, -0.5, p.z ) );
    } else if ( uPat == 2 ) {
      float d = 9.0;
      d = min( d, length( p - vec3( -0.52, 0.62, 0.48 ) ) - 0.25 ); d = min( d, length( p - vec3( 0.62, 0.50, 0.42 ) ) - 0.19 );
      d = min( d, length( p - vec3( 0.12, 0.92, 0.28 ) ) - 0.17 ); d = min( d, length( p - vec3( -0.90, -0.10, 0.25 ) ) - 0.17 );
      d = min( d, length( p - vec3( 0.9, 0.05, -0.35 ) ) - 0.24 ); d = min( d, length( p - vec3( -0.35, 0.45, -0.85 ) ) - 0.28 );
      d = min( d, length( p - vec3( 0.35, -0.1, -0.95 ) ) - 0.25 ); d = min( d, length( p - vec3( -0.2, 0.95, -0.35 ) ) - 0.2 );
      c = mix( c, uFur2, aa( d + wob ) );
    } else if ( uPat == 3 ) {
      float d = min( ell( p, vec3( -0.62, 0.42, 0.55 ), vec3( 0.52, 0.60, 0.75 ) ), ell( p, vec3( 0.55, 0.35, -0.75 ), vec3( 0.6, 0.62, 0.55 ) ) );
      c = mix( c, uFur2, aa( d + wob ) );
    } else if ( uPat == 4 ) {
      float d = min( ell( p, vec3( 0.0, -0.62, 0.7 ), vec3( 0.62, 0.62, 0.7 ) ), max( abs( p.x ) - 0.13 * smoothstep( 0.75, -0.1, p.y ), max( p.y - 0.72, -p.z ) ) );
      c = mix( c, uLight, aa( d + wob * 0.4 ) );
    }
    if ( uSp == 5 ) { // fox: white cheeks that sweep up beside the nose
      float d = p.y + 0.12 - 0.42 * smoothstep( 0.12, 0.85, abs( p.x ) ) + 0.1 * smoothstep( 0.0, 0.2, 0.2 - abs( p.x ) );
      c = mix( c, uLight, aa( max( d * 0.7 + wob * 0.4, 0.12 - p.z - p.y * 0.55 + wob ) ) );
    }
    // rosy cheeks
    float b = length( ( vec3( abs( p.x ), p.y, p.z ) - vec3( 0.74, -0.33, 0.60 ) ) * vec3( 1.0, 1.35, 1.0 ) );
    c = mix( c, vec3( 1.0, 0.42, 0.44 ), 0.50 * ( 1.0 - smoothstep( 0.10, 0.25, b ) ) );
  } else if ( uKind == 1 ) {
    if ( uPat == 1 ) c = mix( c, uFur2, aa( max( abs( fract( p.y * 1.9 + 0.12 + 0.12 * abs( p.x ) ) - 0.5 ) - 0.17 + wob * 0.6, 0.15 - abs( p.x ) - max( -p.z, 0.0 ) * 2.0 ) ) );
    else if ( uPat == 2 ) {
      float d = 9.0;
      d = min( d, length( p - vec3( -0.8, 0.15, 0.4 ) ) - 0.3 ); d = min( d, length( p - vec3( 0.75, -0.35, 0.45 ) ) - 0.28 );
      d = min( d, length( p - vec3( 0.55, 0.4, -0.7 ) ) - 0.32 ); d = min( d, length( p - vec3( -0.4, -0.3, -0.85 ) ) - 0.34 );
      c = mix( c, uFur2, aa( d + wob ) );
    } else if ( uPat == 3 ) c = mix( c, uFur2, aa( ell( p, vec3( 0.8, 0.0, -0.3 ), vec3( 0.62, 0.85, 0.9 ) ) + wob ) );
    float belly = ell( vec3( p.x, p.y, 0.0 ), vec3( 0.0, uSp == 3 ? -0.05 : -0.12, 0.0 ), vec3( uPat == 4 ? 0.62 : 0.56, uPat == 4 ? 1.1 : 0.72, 1.0 ) );
    c = mix( c, uLight, aa( max( belly + wob * 0.3, 0.12 - p.z ) ) );
  } else if ( uKind == 2 ) {
    if ( uPat == 1 ) c = mix( c, uFur2, aa( abs( fract( p.y * 1.5 ) - 0.5 ) - 0.16 ) * step( -0.55, p.y ) );
    if ( uPat == 4 || uSp == 5 ) c = mix( c, uTip, aa( p.y + 0.32 + wob * 2.0 ) );
  } else if ( uKind == 3 ) {
    if ( uPat == 1 ) c = mix( c, uFur2, aa( abs( fract( p.y * 3.6 ) - 0.5 ) - 0.2 ) );
    if ( uSp == 5 ) c = mix( c, uLight, aa( 0.66 - p.y + sin( atan( p.x, p.z ) * 5.0 ) * 0.05 ) );
    else if ( uSp == 1 && uPat != 0 ) c = mix( c, uPat == 4 ? uLight : uFur2, aa( 0.7 - p.y + wob ) );
    else if ( uSp == 0 && uPat == 4 ) c = mix( c, uLight, aa( 0.86 - p.y + wob ) );
  } else if ( uKind == 4 ) {
    if ( uSp == 5 ) c = mix( c, uTip, aa( 0.62 - p.y + wob ) );
  }
  return c;
}
// no animal is as bright as paint: colours come a little nearer to each other, dark ones keep some light
vec3 furTone( vec3 c ) { float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); return mix( vec3( l ), c, 0.96 ) * 0.92 + 0.008; }`;

export function coatMaterial(look, kind, norm, { bend = null, fur } = {}) {
  const m = new THREE.MeshLambertMaterial();
  m.defines = { CC_RIM: '' };
  const u = {
    uFur: { value: col(fur || look.fur) }, uFur2: { value: col(look.fur2) }, uLight: { value: col(look.light) }, uTip: { value: col(look.tip) },
    uPat: { value: PAT[look.pattern] || 0 }, uKind: { value: KIND[kind] }, uSp: { value: SPECIES.indexOf(look.species) },
    uNorm: { value: new THREE.Vector3(...norm) }, uBend: bend || { value: new THREE.Vector3(0, 0, 1) },
  };
  m.userData.u = u; m.userData.frag = COAT_FRAG; m.userData.kind = kind; m.userData.bend = bend; m.defines.ROUGH = '0.70'; u.tHair = { value: hairMap() };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); onIsle(s);
    s.vertexShader = 'uniform vec3 uNorm; varying vec3 vO, vF, vFn;\n' + (bend ? BEND + '\n' : '') + s.vertexShader
      .replace('#include <beginnormal_vertex>', bend ? '#include <beginnormal_vertex>\n vec3 bp = position; bendIt( bp, objectNormal );' : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', `${bend ? 'vec3 transformed = bp;' : '#include <begin_vertex>'}\n vO = position / uNorm; vF = position; vFn = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COAT_FRAG + HAIR).replace('#include <color_fragment>', 'vec4 hr = hairAt( vF, vFn ); diffuseColor.rgb = furTone( coat( vO + ( hr.gbr - 0.5 ) * 0.03 ) ) * ( 0.72 + 0.20 * hr.r + 0.16 * hr.g ); occ = 0.80 + 0.20 * hr.r;');
  };
  m.customProgramCacheKey = () => 'coat' + (bend ? 'b' : '');
  if (bend) { const d = m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { s.uniforms.uBend = bend; s.vertexShader = BEND + '\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position, bn = vec3( 0.0, 1.0, 0.0 ); bendIt( transformed, bn );'); }; d.customProgramCacheKey = () => 'bend'; } // a bent tail throws a bent shadow
  return m;
}
// Bends a part that stands along +Y into an arc: uBend.x forwards, uBend.y sideways (total radians), uBend.z length.
const BEND = /* glsl */`
uniform vec3 uBend;
void bendIt( inout vec3 p, inout vec3 n ) {
  for ( int i = 0; i < 2; i ++ ) {
    float k = ( i == 0 ? uBend.x : uBend.y ) / uBend.z; if ( abs( k ) < 0.0005 ) continue;
    float y = max( p.y, 0.0 ), a = k * y, s = sin( a ), c = cos( a ), R = 1.0 / k;
    if ( i == 0 ) { float o = p.z; p.z = R - ( R - o ) * c; p.y = p.y < 0.0 ? p.y : ( R - o ) * s; n.yz = vec2( n.y * c - n.z * s, n.y * s + n.z * c ); }
    else { float o = p.x; p.x = R - ( R - o ) * c; p.y = p.y < 0.0 ? p.y : ( R - o ) * s; n.xy = vec2( n.x * c + n.y * s, - n.x * s + n.y * c ); }
  }
}`;

// ---------- head shape ----------
// Point on the head for a direction (yaw 0 = forwards, pitch up), pushed out by `lift`.
export function headPoint(yaw, pitch, lift = 0, R = HEAD.r) {
  const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  return shapeHead(d, R, lift);
}
function shapeHead(d, R, lift = 0) {
  const cheek = 1 + 0.07 * Math.max(0, 1 - Math.abs(d.y + 0.35) * 1.9), flat = d.y < -0.6 ? 0.96 : 1;
  const v = new THREE.Vector3(d.x * R[0] * cheek, d.y * R[1] * flat, d.z * R[2] * (1 + (cheek - 1) * 0.6));
  if (lift) v.addScaledVector(new THREE.Vector3(d.x / R[0], d.y / R[1], d.z / R[2]).normalize(), lift);
  return v;
}
function headGeo(R) {
  const g = G.sph(1, 40, 28), a = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); v.copy(shapeHead(v, R)); a.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); fixSeam(g); return g;
}
function fixSeam(g) { // sphere seams keep a visible line unless both columns share a normal
  const p = g.attributes.position, n = g.attributes.normal, map = new Map();
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; (map.get(k) || map.set(k, []).get(k)).push(i); }
  const v = new THREE.Vector3(), t = new THREE.Vector3();
  map.forEach(l => { if (l.length < 2) return; v.set(0, 0, 0); l.forEach(i => v.add(t.fromBufferAttribute(n, i))); v.normalize(); l.forEach(i => n.setXYZ(i, v.x, v.y, v.z)); });
}
// A small curved patch that hugs a surface; point(u, v) with u, v in -1..1 returns a position.
function patch(point, w = 10, h = 10) {
  const g = new THREE.PlaneGeometry(2, 2, w, h), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const v = point(a.getX(i), a.getY(i)); a.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); g.userData.uv0 = Float32Array.from(g.attributes.uv.array); return g;
}

// ---------- faces (drawn on one small texture per pet) ----------
export const EYES = ['open', 'joy', 'sleep', 'sad', 'wow', 'look'];
export const MOUTHS = ['smile', 'grin', 'oh', 'sad', 'tongue', 'chew', 'none', 'cat'];
const CELL = 160;
function drawFace(look) {
  const c = document.createElement('canvas'); c.width = CELL * 4; c.height = CELL * 4;
  const g = c.getContext('2d'), ink = '#2a1c2e', soft = look.dark ? '#ffffff' : ink, e = look.eyes;
  g.lineCap = g.lineJoin = 'round';
  const at = (i, fn) => { g.save(); g.translate((i % 4) * CELL + CELL / 2, Math.floor(i / 4) * CELL + CELL / 2); g.beginPath(); g.rect(-CELL / 2, -CELL / 2, CELL, CELL); g.clip(); fn(); g.restore(); };
  const ov = (x, y, a, b, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  const eye = (ry, look2 = 0, wide = 1) => {
    if (look.dark) ov(0, 2, 54 * wide, ry + 6, '#' + shade(look.fur, 0.45).getHexString());
    ov(0, 2, 49 * wide, ry, ink);
    const gr = g.createLinearGradient(0, -ry, 0, ry); gr.addColorStop(0, '#' + shade(e, -0.45).getHexString()); gr.addColorStop(0.55, e); gr.addColorStop(1, '#' + shade(e, 0.55).getHexString());
    ov(look2, 5, 40 * wide, ry - 9, gr);
    ov(look2, 2, 24 * wide, ry - 24, '#170f1b');
    ov(-15 + look2, -ry * 0.38, 16, 19, '#fff'); ov(17 + look2, ry * 0.36, 8, 9, 'rgba(255,255,255,.92)');
  };
  const curve = (dir, w = 13) => { [[look.dark ? 'rgba(255,255,255,.85)' : null, w + 9], [ink, w]].forEach(([s, lw]) => { if (!s) return; g.strokeStyle = s; g.lineWidth = lw; g.beginPath(); g.moveTo(-42, dir * 14); g.quadraticCurveTo(0, -dir * 40, 42, dir * 14); g.stroke(); }); };
  at(0, () => eye(60)); at(1, () => curve(1)); at(2, () => curve(-1));
  at(3, () => { eye(50); ov(0, 40, 26, 9, 'rgba(255,255,255,.55)'); });
  at(4, () => eye(68, 0, 1.08)); at(5, () => eye(58, 12));
  const M = 8, open = (w, h) => { g.beginPath(); g.moveTo(-w, -20); g.quadraticCurveTo(0, -6, w, -20); g.quadraticCurveTo(w * 0.9, h, 0, h); g.quadraticCurveTo(-w * 0.9, h, -w, -20); g.closePath(); };
  const w3 = (y = -26, k = 1) => { g.strokeStyle = soft; g.lineWidth = 10; g.beginPath(); g.moveTo(0, y - 24); g.lineTo(0, y); g.moveTo(-40 * k, y - 4); g.quadraticCurveTo(-22 * k, y + 26, 0, y); g.quadraticCurveTo(22 * k, y + 26, 40 * k, y - 4); g.stroke(); };
  at(M, () => w3()); at(M + 7, () => w3());
  at(M + 1, () => { open(48, 54); g.fillStyle = '#7c2140'; g.fill(); g.save(); g.clip(); ov(0, 50, 34, 30, '#ff7d95'); g.restore(); g.strokeStyle = soft; g.lineWidth = 8; g.stroke(); });
  at(M + 2, () => { ov(0, 4, 24, 28, soft); ov(0, 4, 17, 21, '#7c2140'); });
  at(M + 3, () => { g.strokeStyle = soft; g.lineWidth = 10; g.beginPath(); g.moveTo(-32, 14); g.quadraticCurveTo(0, -26, 32, 14); g.stroke(); });
  at(M + 4, () => { w3(); g.fillStyle = '#ff7d95'; g.beginPath(); g.moveTo(-18, -16); g.quadraticCurveTo(-24, 48, 0, 50); g.quadraticCurveTo(24, 48, 18, -16); g.closePath(); g.fill(); g.strokeStyle = '#d9536f'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -4); g.lineTo(0, 26); g.stroke(); });
  at(M + 5, () => { g.strokeStyle = soft; g.lineWidth = 10; g.beginPath(); g.moveTo(-26, 0); g.quadraticCurveTo(-8, -14, 0, 0); g.quadraticCurveTo(8, 14, 26, 0); g.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function setCell(geo, i) {
  const uv = geo.attributes.uv, u0 = geo.userData.uv0, x = i % 4, y = Math.floor(i / 4);
  if (geo.userData.cell === i) return; geo.userData.cell = i;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (x + u0[k * 2]) / 4, 1 - (y + 1 - u0[k * 2 + 1]) / 4);
  uv.needsUpdate = true;
}

// ---------- building ----------
const PINK = '#ffb0c4';
export function lookOf(pet) {
  const fur = hex(pet.fur, '#f4a259'), species = SPECIES.includes(pet.species) ? pet.species : 'cat', fox = species === 'fox', pattern = PAT[pet.pattern] ? pet.pattern : 'solid';
  return { species, fur, fur2: hex(pet.fur2, '#fbf7f2'), pattern, eyes: hex(pet.eyes, '#4caf50'), dark: lum(fur) < 0.07,
    light: pattern === 'tuxedo' ? '#ffffff' : fox ? '#fff7ee' : '#' + shade(fur, 0.62).getHexString(), tip: pattern === 'tuxedo' ? '#ffffff' : fox ? '#553a4a' : fur };
}
const gloss = c => { const m = new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: '#777777' }); return m; };

// Returns { root, j (joints), setFace(eyeL, eyeR, mouth), bends, look, anchors, dispose }
export const HIP = 0.27, ANKLE = 0.178; // how high the legs begin, and how long they are down to the ankle
export function buildPet(pet, { shadow = true } = {}) {
  const look = lookOf(pet), sp = look.species, baby = pet.age === 'baby', root = new THREE.Group(), j = {}, disposables = [], cuts = { head: { value: 1 }, body: { value: 1 }, limb: { value: 1 }, arm: { value: 1 } }; // cuts: how much of the fur is left under clothes
  const bends = { tail: { value: new THREE.Vector3(0, 0, 1) }, earL: { value: new THREE.Vector3(0, 0, 1) }, earR: { value: new THREE.Vector3(0, 0, 1) } };
  const add = (parent, geo, m, p = [0, 0, 0], r = [0, 0, 0]) => { const o = mesh(geo, m, shadow); o.position.set(...p); o.rotation.set(...r); parent.add(o); disposables.push(geo, m); if (m.userData.depth) { o.customDepthMaterial = m.userData.depth; disposables.push(m.userData.depth); } if (m.userData.u && !m.userData.bare) { const f = furOn(geo, m, m.userData.kind, sp, { bend: m.userData.bend, BEND, eye: m.userData.kind === 'head' ? [sp === 'bird' ? 0.52 : 0.46, sp === 'bunny' ? 0.05 : 0.02, 0.33, 0.37] : null, cut: m.userData.cut || (m.userData.kind === 'head' ? cuts.head : m.userData.kind === 'body' ? cuts.body : m.userData.kind === 'limb' ? cuts.limb : undefined) }); o.add(f); disposables.push(f.material, f); } return o; };
  const joint = (name, parent, p) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); j[name] = g; return g; };
  const hR = HEAD.r.slice(), bR = BODY.r.slice();
  if (sp === 'bird') { bR[0] = 0.37; bR[1] = 0.36; bR[2] = 0.33; }
  if (sp === 'bear') { bR[0] = 0.385; bR[2] = 0.335; }
  if (sp === 'bunny') { hR[0] = 0.53; }

  const hips = joint('hips', root, [0, BODY.y, 0]);
  add(hips, eggGeo(bR), coatMaterial(look, 'body', bR));
  const headY = HEAD.y - BODY.y, neck = joint('head', hips, [0, headY - 0.4, 0]), head = new THREE.Group(); head.position.y = 0.4; neck.add(head); j.skull = head;
  add(head, headGeo(hR), coatMaterial(look, 'head', hR));

  // eyes
  const face = drawFace(look); disposables.push(face);
  const faceMat = new THREE.MeshLambertMaterial({ map: face, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.12 }); faceMat.defines = { ROUGH: '0.10' }; /* eyes are wet: they mirror the sky */ disposables.push(faceMat);
  const eyeYaw = sp === 'bird' ? 0.52 : 0.46, eyePitch = sp === 'bunny' ? 0.05 : 0.02, eyeW = 0.30, eyeH = 0.35;
  const eyeGeo = s => patch((u, v) => headPoint(s * eyeYaw + u * eyeW, eyePitch + v * eyeH, 0.006, hR));
  const eL = new THREE.Mesh(eyeGeo(-1), faceMat), eR = new THREE.Mesh(eyeGeo(1), faceMat); eL.renderOrder = eR.renderOrder = 2; head.add(eL, eR); disposables.push(eL.geometry, eR.geometry);

  // muzzle, nose and mouth
  let mouth = null, beakLow = null;
  const light = coatMaterial({ ...look, species: 'cat', pattern: 'solid' }, 'limb', [1, 1, 1], { fur: look.pattern === 'tuxedo' ? '#ffffff' : sp === 'fox' ? '#fff7ee' : shade(look.fur, sp === 'cat' ? 0.5 : 0.6) }); light.userData.bare = true;
  const muz = (r, p) => { add(head, G.sph(1, 24, 18).scale(...r), light, p); mouth = new THREE.Mesh(patch((u, v) => { const a = u * 0.62, b = -0.34 + v * 0.6; const d = new THREE.Vector3(Math.sin(a) * Math.cos(b) * r[0], Math.sin(b) * r[1], Math.cos(a) * Math.cos(b) * r[2]); return d.multiplyScalar(1.012).add(new THREE.Vector3(...p)); }), faceMat); };
  const noseC = look.dark && sp !== 'fox' ? '#ff9db0' : { cat: '#ff8fa3', bunny: '#ff8fa3', dog: '#3a2a35', bear: '#4a3038', fox: '#2f2230' }[sp];
  if (sp === 'bird') {
    const beak = new Builder().add(beakGeo(0.15, 0.10, 0.23, 1), ['#ff9a1f', '#ffc04a']).build(), low = new Builder().add(beakGeo(0.115, 0.055, 0.165, -1), ['#ea7a12', '#ff9a1f']).build();
    add(head, beak, mat(), [0, -0.075, 0.455]); beakLow = joint('beak', head, [0, -0.085, 0.455]); add(beakLow, low, mat());
  } else {
    if (sp === 'dog') muz([0.215, 0.165, 0.20], [0, -0.15, 0.42]); else if (sp === 'bear') muz([0.205, 0.155, 0.16], [0, -0.145, 0.43]);
    else if (sp === 'fox') muz([0.17, 0.125, 0.235], [0, -0.155, 0.42]); else if (sp === 'bunny') muz([0.165, 0.115, 0.10], [0, -0.155, 0.445]); else muz([0.165, 0.11, 0.10], [0, -0.15, 0.448]);
    mouth.renderOrder = 3; head.add(mouth); disposables.push(mouth.geometry);
    const np = { cat: [0, -0.085, 0.545, 0.042, 0.03], bunny: [0, -0.09, 0.545, 0.038, 0.028], dog: [0, -0.055, 0.60, 0.07, 0.052], bear: [0, -0.065, 0.575, 0.062, 0.045], fox: [0, -0.10, 0.645, 0.052, 0.042] }[sp];
    add(head, G.sph(1, 16, 12).scale(np[3], np[4], 0.035), gloss(noseC), np.slice(0, 3));
    if (sp === 'bunny') add(head, G.rbox(0.075, 0.06, 0.025, 0.012), mat({ vertexColors: false, color: '#ffffff' }), [0, -0.245, 0.525], [0.12, 0, 0]);
    if (sp === 'cat') { const w = new Builder(), wc = look.dark ? '#e8dde6' : '#6b5866'; [-1, 1].forEach(s => [-1, 0, 1].forEach(k => w.add(G.tube([[s * 0.15, -0.14 + k * 0.018, 0.5], [s * 0.31, -0.14 + k * 0.05, 0.46], [s * 0.45, -0.155 + k * 0.085, 0.36]], 0.006, 6, 4), wc))); add(head, w.build(), mat({ rim: false })); }
  }

  // ears
  const furEar = s => s < 0 && look.pattern === 'patches' ? look.fur2 : look.fur;
  [-1, 1].forEach(s => {
    const n = s < 0 ? 'earL' : 'earR', inner = coatPlain(sp === 'fox' ? '#fff0e6' : PINK);
    if (sp === 'cat' || sp === 'fox') {
      const h = sp === 'fox' ? 0.46 : 0.36, w = sp === 'fox' ? 0.19 : 0.18;
      const e = joint(n, head, headPoint(s * 0.86, 0.80, -0.08, hR).toArray()); e.rotation.set(-0.12, s * 0.42, -s * 0.34); e.userData.rest = e.rotation.clone();
      add(e, earGeo(w, h, 0.075), coatMaterial(look, 'ear', [w, h, 0.1], { fur: furEar(s) }));
      add(e, earGeo(w * 0.64, h * 0.70, 0.03), inner, [0, 0.03, 0.058]);
    } else if (sp === 'bunny') {
      const e = joint(n, head, headPoint(s * 0.55, 1.02, -0.06, hR).toArray()); e.rotation.set(-0.10, 0, -s * 0.16); e.userData.rest = e.rotation.clone();
      const L = 0.72; bends[n].value.set(-0.25, 0, L);
      add(e, leafGeo(0.125, L, 0.06), coatMaterial(look, 'ear', [0.125, L, 0.06], { bend: bends[n], fur: furEar(s) }));
      const pink = coatMaterial({ ...look, pattern: 'solid' }, 'limb', [1, 1, 1], { bend: bends[n], fur: PINK }); pink.userData.bare = true; add(e, leafGeo(0.07, L * 0.82, 0.024), pink, [0, 0.03, 0.045]);
    } else if (sp === 'bear') {
      const e = joint(n, head, headPoint(s * 0.92, 0.74, -0.02, hR).toArray()); e.rotation.set(0, s * 0.3, -s * 0.5); e.userData.rest = e.rotation.clone();
      add(e, G.sph(1, 22, 16).scale(0.165, 0.165, 0.09), coatMaterial(look, 'ear', [0.2, 0.2, 0.2], { fur: furEar(s) }), [0, 0.06, 0]);
      add(e, G.sph(1, 18, 12).scale(0.098, 0.098, 0.05), inner, [0, 0.055, 0.056]);
    } else if (sp === 'dog') {
      const e = joint(n, head, headPoint(s * 0.98, 0.86, -0.03, hR).toArray()); e.rotation.set(0.1, s * 0.2, s * -2.15); e.userData.rest = e.rotation.clone();
      const L = 0.66; bends[n].value.set(0.05, s * 0.72, L);
      const f = s < 0 && (look.pattern === 'patches' || look.pattern === 'spots') ? look.fur2 : '#' + shade(look.fur, -0.28).getHexString();
      add(e, leafGeo(0.185, L, 0.085), coatMaterial({ ...look, pattern: 'solid' }, 'ear', [0.18, L, 0.08], { bend: bends[n], fur: f }));
    } else if (sp === 'bird' && s < 0) {
      const e = joint('tuft', head, [0, hR[1] - 0.03, 0.02]); // head feathers
      [[-0.35, 0.18], [0, 0.27], [0.35, 0.18]].forEach(([a, h]) => add(e, leafGeo(0.06, h, 0.045), coatPlain(shade(look.fur, a ? -0.12 : 0)), [a * 0.12, 0, 0], [-0.35, 0, -a * 1.6]));
    }
  });

  // arms or wings, legs
  [-1, 1].forEach(s => {
    const a = joint(s < 0 ? 'armL' : 'armR', hips, [s * bR[0] * 0.86, 0.165, 0.02]), l = joint(s < 0 ? 'legL' : 'legR', root, [s * 0.155, 0.27, 0.0]), shin = joint(s < 0 ? 'shinL' : 'shinR', l, [0, 0, 0]), foot = joint(s < 0 ? 'footL' : 'footR', l, [0, -ANKLE, 0]); // the shin can grow and shrink, the foot turns by itself
    if (sp === 'bird') {
      add(a, wingGeo(s), coatMaterial({ ...look, pattern: 'solid', species: 'cat' }, 'limb', [1, 1, 1], { fur: '#' + shade(look.fur, -0.2).getHexString() }));
      const f = new Builder().add(G.cap(0.028, 0.05), '#f08a24', { p: [0, -0.03, 0] }); [-0.45, 0, 0.45].forEach(t => f.add(G.cap(0.032, 0.09), '#f08a24', { p: [Math.sin(t) * 0.075, -0.057, 0.05 + Math.cos(t) * 0.05], r: [Math.PI / 2, 0, -t] }));
      add(shin, new Builder().add(G.cap(0.028, 0.12), '#f08a24', { p: [0, -0.115, 0] }).build(), mat()); add(foot, f.build(), mat());
    } else {
      const armM = coatMaterial(look, 'limb', [0.12, 0.42, 0.12]); armM.userData.cut = cuts.arm; add(a, G.cap(0.098, 0.24, 8, 16).translate(0, -0.15, 0), armM);
      const wide = sp === 'bunny' ? 1.18 : sp === 'bear' ? 1.12 : 1, legM = coatMaterial(look, 'limb', [0.14, 0.32, 0.14]);
      add(shin, G.cap(0.115 * wide, 0.1, 8, 16).translate(0, -0.09, 0), legM);
      add(foot, G.sph(1, 18, 12).scale(0.125 * wide, 0.095, 0.185 * wide), coatMaterial({ ...look, pattern: look.pattern === 'tuxedo' ? 'tuxedo' : 'solid' }, 'limb', [0.3, 0.09, 0.3], { fur: look.pattern === 'tuxedo' || sp === 'fox' ? look.tip : look.fur }), [0, 0, 0.055]);
    }
  });

  // tail
  const tail = joint('tail', hips, [0, -0.13, -bR[2] * 0.82]);
  if (sp === 'cat') { const L = 0.95; bends.tail.value.set(1.9, 0, L); tail.rotation.x = -1.95; add(tail, tailGeo(L, t => 0.072 * (1 - 0.18 * t)), coatMaterial(look, 'tail', [1, L, 1], { bend: bends.tail })); }
  else if (sp === 'dog') { const L = 0.48; bends.tail.value.set(1.5, 0, L); tail.rotation.x = -1.15; add(tail, tailGeo(L, t => 0.085 * (1 - 0.35 * t)), coatMaterial(look, 'tail', [1, L, 1], { bend: bends.tail })); }
  else if (sp === 'fox') { const L = 0.95; bends.tail.value.set(1.35, 0, L); tail.rotation.x = -1.75; add(tail, tailGeo(L, t => 0.05 + 0.185 * Math.sin(Math.PI * Math.pow(t, 0.78)) * (1 - 0.25 * t)), coatMaterial(look, 'tail', [1, L, 1], { bend: bends.tail })); }
  else if (sp === 'bunny') { bends.tail.value.set(0, 0, 0.3); const b = new Builder(), k = shade(look.fur, 0.65); [[0, 0, 0, 0.12], [0.07, 0.05, 0, 0.08], [-0.07, 0.05, 0.01, 0.08], [0, 0.09, 0.02, 0.085], [0.05, -0.05, 0, 0.08], [-0.05, -0.05, 0, 0.08], [0, 0, -0.07, 0.085]].forEach(([x, y, z, r]) => b.add(G.sph(r, 14, 10), k, { p: [x, y, z] })); add(tail, b.build(), mat(), [0, 0.02, -0.04]); }
  else if (sp === 'bear') { add(tail, G.sph(0.1, 16, 12), coatMaterial({ ...look, pattern: 'solid' }, 'tail', [1, 1, 1]), [0, 0.02, -0.03]); }
  else { [[-0.42, 0.34], [0, 0.42], [0.42, 0.34]].forEach(([a, h], i) => add(tail, leafGeo(0.085, h, 0.03), coatPlain(i === 1 && look.pattern !== 'solid' ? look.fur2 : shade(look.fur, i === 1 ? -0.08 : -0.25)), [a * 0.12, 0.02, 0], [-1.25, 0, -a])); }

  const setFace = (l, r, m) => { setCell(eL.geometry, EYES.indexOf(l)); setCell(eR.geometry, EYES.indexOf(r)); if (mouth) setCell(mouth.geometry, 8 + MOUTHS.indexOf(m)); if (beakLow) beakLow.rotation.x = { grin: 0.55, oh: 0.45, tongue: 0.6, chew: 0.25 }[m] || 0; };
  setFace('open', 'open', 'smile');
  if (baby) { root.scale.setScalar(0.8); neck.scale.setScalar(1.13); }
  const size = baby ? 0.8 : 1;
  return { root, j, bends, look, setFace, hR, bR, size, baby, species: sp, cuts, dispose: () => disposables.forEach(d => d.dispose()) };
}

const plainCache = new Map();
export function coatPlain(c) { const k = '#' + col(c).getHexString(); if (!plainCache.has(k)) { const m = mat({ vertexColors: false, color: k }); m.dispose = () => {}; plainCache.set(k, m); } return plainCache.get(k); }

function eggGeo(R) {
  const g = G.sph(1, 30, 22), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const y = a.getY(i), k = 1 + 0.10 * Math.max(0, -y) - 0.16 * Math.max(0, y) * Math.max(0, y); a.setXYZ(i, a.getX(i) * R[0] * k, y * R[1], a.getZ(i) * R[2] * k); }
  g.computeVertexNormals(); fixSeam(g); return g;
}
// a pointed ear: a soft cone, flat front to back
function earGeo(w, h, d) {
  const g = G.sph(1, 20, 18), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const t = (a.getY(i) + 1) / 2, k = Math.pow(1 - t, 0.62) * 1.25 * Math.min(1, t * 7 + 0.35), l = Math.hypot(a.getX(i), a.getZ(i)) || 1; a.setXYZ(i, a.getX(i) / l * w * k * Math.min(1, l * 9), t * h, a.getZ(i) / l * d * k * Math.min(1, l * 9)); }
  g.computeVertexNormals(); fixSeam(g); return g;
}
// long rounded leaf standing on Y=0: bunny ears, dog ears, feathers
function leafGeo(w, h, d) {
  const g = G.sph(1, 16, 18), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const t = (a.getY(i) + 1) / 2, k = 0.62 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 0.95)); a.setXYZ(i, a.getX(i) * w * k, t * h, a.getZ(i) * d * k); }
  g.computeVertexNormals(); fixSeam(g); return g;
}
function tailGeo(L, rad) {
  const N = 26, M = 14, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, cap = Math.min(1, Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.9) / 0.1), 2)))); pts.push([Math.max(0.0005, rad(t) * cap), t * L]); }
  return G.lathe(pts, M);
}
function wingGeo(s) {
  const g = G.sph(1, 20, 16), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const t = (1 - a.getY(i)) / 2; a.setXYZ(i, a.getX(i) * 0.06 + s * 0.02, -t * 0.46 + 0.05, a.getZ(i) * (0.17 * (1 - t * 0.45)) - t * t * 0.1); }
  g.computeVertexNormals(); fixSeam(g); return g;
}
function beakGeo(w, h, l, up) {
  const g = G.sph(1, 18, 14), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const t = clamp((z + 0.2) / 1.2), k = 1 - 0.6 * t * t; if (y * up < 0) y *= 0.12; a.setXYZ(i, x * w * k, y * h * (1 - 0.55 * t) - (up > 0 ? t * t * 0.035 : 0), z * l * (z < 0 ? 0.3 : 1)); }
  g.computeVertexNormals(); fixSeam(g); return g;
}
