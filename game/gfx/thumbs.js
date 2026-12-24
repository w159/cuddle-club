// Little pictures of real models: pet portraits, clothes on a hanger-head, furniture, gliders. Drawn once and kept.
import { THREE, mesh, U, NO_ISLE, ROOM, wear, expose, blended } from './core.js';
import { A } from '../app.js';
import { buildPet } from '../pet/model.js';
import { dressPet } from '../pet/items.js';

let sc, cam, rt, N = 192; const kept = new Map();
function setup() { sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#e8f5ff', '#d8b9c6', 3.1)); const s = new THREE.DirectionalLight('#fff0d8', 3.3); s.position.set(3, 6, 6); sc.add(s); cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60); rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace; }
// the shaders of a portrait are thrown away with the pet it was built from, and building them again stops the game for a moment. So they are kept
const held = new Set(), hold = () => A.renderer.info.programs.forEach(p => { if (!held.has(p)) { held.add(p); p.usedTimes++; } });
function inside(o, f) { // with the light and the target that portraits have
  if (!sc) setup(); const r = A.renderer, isle = U.isle.value, lamp = U.lamp.value, eye = r.toneMappingExposure; U.isle.value = NO_ISLE; U.lamp.value = 0; wear(ROOM); expose(r, 1); sc.add(o); const old = r.getRenderTarget(), ca = r.getClearAlpha(), cc = r.getClearColor(new THREE.Color()); const sh = r.shadowMap.enabled; r.shadowMap.enabled = false; r.setRenderTarget(rt); blended(o, () => f(r)); hold(); r.setRenderTarget(old); r.setClearColor(cc, ca); r.shadowMap.enabled = sh; sc.remove(o); U.isle.value = isle; U.lamp.value = lamp; expose(r, eye); A.redraw = true;
}
const look = ([from, at, fov = 24]) => r => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(...from); cam.lookAt(...at); r.setClearColor(0, 0); r.clear(); r.render(sc, cam); };
export function snap(o, from, at, fov) { const px = new Uint8Array(N * N * 4), draw = look([from, at, fov]); inside(o, r => { draw(r); r.readRenderTargetPixels(rt, 0, 0, N, N, px); }); return picture(px); }
function picture(px) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), id = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = (y * N + x) * 4, b = ((N - 1 - y) * N + x) * 4, al = px[b + 3]; for (let k = 0; k < 3; k++) id.data[a + k] = al ? Math.min(255, Math.round(px[b + k] * 255 / al)) : 0; id.data[a + 3] = al; } g.putImageData(id, 0, 0); return c.toDataURL();
}
const VIEW = { full: [[1.1, 1.45, 5.6], [0, 0.86, 0], 24], head: [[0.7, 1.45, 4.4], [0, 1.12, 0], 24], hat: [[0.9, 1.75, 4.2], [0, 1.38, 0], 24], face: [[0.35, 1.2, 3.4], [0, 1.08, 0], 24], neck: [[0.5, 1.05, 3.4], [0, 0.78, 0], 24], body: [[1.5, 1.0, 4.2], [0, 0.62, 0], 24], back: [[-2.0, 1.4, -4.0], [0, 0.75, 0], 24] };
const keyOf = (pet, view) => view + JSON.stringify([pet.species, pet.fur, pet.fur2, pet.pattern, pet.eyes, pet.hat, pet.face, pet.neck, pet.body, pet.outfit, pet.age]);
export function petThumb(pet, view = 'head') { const k = keyOf(pet, view); if (!kept.has(k)) { const P = buildPet(pet, { shadow: false }); dressPet(P, pet); kept.set(k, snap(P.root, ...VIEW[view])); P.dispose(); } if (kept.size > 260) kept.delete(kept.keys().next().value); return kept.get(k); }
// draws the portraits of these pets ahead of time, so the first message from a friend slides in smoothly. A pet with fur and clothes is too much work for
// one beat of the game, so it is done in small steps with a rest after each: build, dress, shaders, a few parts at a time to the graphics chip, the picture
const rest = ms => new Promise(f => setTimeout(f, ms));
export async function warm(pets, every = 300) {
  for (const p of pets) {
    await rest(every); const k = keyOf(p, 'head'); if (kept.has(k)) continue; const P = buildPet(p, { shadow: false }), parts = [], draw = look(VIEW.head); await rest(50); dressPet(P, p); await rest(50); inside(P.root, r => { r.compile(sc, cam); }); await rest(every);
    P.root.traverse(o => { if (o.isMesh) parts.push(o); }); for (let i = 0; i < parts.length; i += 6) { parts.forEach((o, j) => o.layers.set(j >= i && j < i + 6 ? 0 : 1)); inside(P.root, draw); await rest(50); } parts.forEach(o => o.layers.set(0));
    let got; const px = new Uint8Array(N * N * 4); inside(P.root, r => { draw(r); got = r.readRenderTargetPixelsAsync(rt, 0, 0, N, N, px); }); /* waits for the chip without holding up the game */ try { await got; if (!kept.has(k)) kept.set(k, picture(px)); } catch (e) { /* it is drawn when it is needed */ } P.dispose();
  }
}
const BACK = ['cape', 'wings', 'jetpack', 'backpack'];
export const itemThumb = (pet, slot, id) => petThumb({ ...pet, age: 'grown', hat: 'none', face: 'none', neck: 'none', body: 'none', [slot]: id }, BACK.includes(id) ? 'back' : slot);
export function meshThumb(key, make, from = [2.4, 2.0, 3.4], at = [0, 0.4, 0], fov = 26) { if (!kept.has(key)) { const o = make(); if (!o) return ''; o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), R = b.getSize(new THREE.Vector3()).length() / 2 || 1, d = new THREE.Vector3(...from).sub(new THREE.Vector3(...at)).normalize().multiplyScalar(R / Math.sin(fov * Math.PI / 360) * 1.02); kept.set(key, snap(o, c.clone().add(d).toArray(), c.toArray(), fov)); } return kept.get(key); }
// fills <img data-th="slot:id"> a few at a time so long lists stay quick
export function fill(root, make) { const l = [...root.querySelectorAll('img[data-th]')]; const go = () => { const t = performance.now(); while (l.length && performance.now() - t < 9) { const i = l.shift(); if (!i.isConnected) continue; i.src = make(i.dataset.th); i.removeAttribute('data-th'); } if (l.length) requestAnimationFrame(go); }; go(); }
