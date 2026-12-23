// What a place sounds like when nobody does anything: wind in the leaves and birds, waves and gulls, crickets after dark, the
// crackle of the fire. All of it is made here from noise and small tones, very softly, under the music and the voices.
import { ears } from './audio.js';

const beds = {}, rnd = (a, b) => a + Math.random() * (b - a); let out = null, wait = 2, pop = 0, level = 1;
// 1 as always, 0 silent: the sound tests listen for one thing at a time
export const placeVolume = v => { level = v; if (out) out.gain.value = v; };
// a bed is noise through a filter that breathes: [filter type, frequency, Q, how much and how slowly it swells]
const BED = { leaves: ['bandpass', 1100, 0.5, 0.5, 0.13], wind: ['bandpass', 420, 1.1, 0.7, 0.09], waves: ['lowpass', 700, 0.4, 0.9, 0.12], hush: ['highpass', 3800, 0.4, 0.3, 0.05], water: ['bandpass', 2300, 0.9, 0.2, 0.6], fire: ['lowpass', 260, 0.7, 0.35, 0.8] };
function bed(e, k) {
  const [type, f, q, deep, slow] = BED[k], s = e.ac.createBufferSource(), fl = e.ac.createBiquadFilter(), swell = e.ac.createGain(), g = e.ac.createGain(), l = e.ac.createOscillator(), lg = e.ac.createGain();
  s.buffer = e.noise; s.loop = true; s.playbackRate.value = k === 'water' ? 0.8 : 0.55; fl.type = type; fl.frequency.value = f; fl.Q.value = q; swell.gain.value = 1 - deep / 2; l.frequency.value = slow; lg.gain.value = deep / 2; l.connect(lg); lg.connect(swell.gain); g.gain.value = 0; s.connect(fl); fl.connect(swell); swell.connect(g); g.connect(out); s.start(0, Math.random()); l.start(); return beds[k] = { g };
}
const voice = (e, pan) => { if (!e.ac.createStereoPanner) return out; const p = e.ac.createStereoPanner(); p.pan.value = pan; p.connect(out); setTimeout(() => p.disconnect(), 6000); return p; };
function tone(e, to, f1, f2, at, len, v, type = 'sine') { const o = e.ac.createOscillator(), g = e.ac.createGain(), t = e.ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.03); }
const CALL = {
  bird(e) { const p = voice(e, rnd(-0.8, 0.8)), base = rnd(2300, 3900), n = 2 + Math.floor(Math.random() * 4), kind = Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) kind === 0 ? tone(e, p, base, base * 1.28, i * 0.13, 0.085, 0.022) : kind === 1 ? tone(e, p, base * 1.2, base * (0.86 + (i % 2) * 0.2), i * 0.19, 0.15, 0.02) : tone(e, p, base * (1 + i * 0.09), base * (1.12 + i * 0.09), i * 0.1, 0.07, 0.02); },
  gull(e) { const p = voice(e, rnd(-0.8, 0.8)), f = rnd(1000, 1250); for (let i = 0; i < 3; i++) tone(e, p, f * 1.25, f * 0.8, i * 0.34, 0.28, 0.014, 'triangle'); },
  cricket(e) { const p = voice(e, rnd(-0.9, 0.9)), f = rnd(3900, 4700); for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) tone(e, p, f, f * 1.01, k * 0.42 + i * 0.036, 0.026, 0.011); },
  owl(e) { const p = voice(e, rnd(-0.7, 0.7)), f = rnd(330, 370); tone(e, p, f, f * 0.96, 0, 0.26, 0.028); tone(e, p, f, f * 0.97, 0.42, 0.16, 0.022); tone(e, p, f * 1.02, f * 0.9, 0.64, 0.5, 0.028); },
  chime(e) { const p = voice(e, rnd(-0.6, 0.6)); [0, 0.22, 0.5].forEach(d => { const f = [1047, 1175, 1319, 1568, 1760][Math.floor(Math.random() * 5)]; tone(e, p, f, f * 0.999, d + rnd(0, 0.1), 1.6, 0.007); }); },
  bells(e) { const p = voice(e, rnd(-0.5, 0.5)); for (let i = 0; i < 8; i++) tone(e, p, 2637 + (i % 2) * 330, 2630 + (i % 2) * 330, i * 0.17, 0.3, 0.006); }, // far away, at Christmas
};
// at: { zone, night 0..1, snow 0..1, inside, sea 0..1 (how near the shore is), water 0..1 (fountain, river), high 0..1 }
export function ambience(dt, at) {
  const e = ears(); if (!e) return; if (!out) { out = e.ac.createGain(); out.gain.value = level; out.connect(e.out); } const n = at.night, z = at.zone, o = !at.inside;
  const want = { leaves: o ? (z === 'woods' ? 0.045 : z === 'green' ? 0.022 : 0.006) : 0, wind: o ? (z === 'peak' ? 0.075 : z === 'canyon' ? 0.05 : 0.012) * (1 + at.high) : 0.006, waves: o ? 0.15 * at.sea : 0, hush: o && at.snow && (z === 'green' || z === 'woods') ? 0.004 : 0, water: o ? 0.05 * at.water : 0, fire: at.inside ? 0.05 : 0 };
  for (const k in want) { const v = e.on ? want[k] : 0, b = beds[k] || (v ? bed(e, k) : null); if (b && b.v !== v) { b.v = v; b.g.gain.setTargetAtTime(v, e.ac.currentTime, 0.9); } }
  if (!e.on) return; if (at.inside) { pop -= dt; if (pop < 0) { pop = Math.random() < 0.3 ? rnd(0.03, 0.12) : rnd(0.2, 1.3); const f = rnd(1300, 3600); tone(e, out, f, f * 0.4, 0, rnd(0.008, 0.022), rnd(0.012, 0.04), 'square'); } }
  wait -= dt; if (wait > 0) return; wait = rnd(2.2, 6.5); const r = Math.random();
  if (at.inside) { if (n > 0.6 && r < 0.12) CALL.owl(e); return; } if (n > 0.6) { r < 0.16 && z !== 'beach' ? CALL.owl(e) : z === 'peak' ? CALL.chime(e) : at.snow && r < 0.5 ? CALL.bells(e) : CALL.cricket(e); return; }
  if (z === 'beach') r < 0.6 ? CALL.gull(e) : CALL.bird(e); else if (z === 'peak' || z === 'canyon') { if (r < 0.5) CALL.chime(e); } else if (at.snow && r < 0.25) CALL.bells(e); else CALL.bird(e);
}
