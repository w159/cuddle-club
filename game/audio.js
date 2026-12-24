// All sound comes out here: a small synth band for the music, effects built from tones and noise, and the recorded voices.
import { S } from './save.js';
import { clips, find } from './voice.js';

let ac = null, master, music, sfxBus, voices, verb, duck, noiseBuf = null;
const on = k => !S || S.settings[k] !== false;
export function wake() { // must run inside a tap or key press
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
    if (!ac) {
      ac = new A({ latencyHint: 'interactive' }); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.connect(ac.destination);
      master = ac.createGain(); master.gain.value = 0.9; master.connect(lim); duck = ac.createGain(); duck.connect(master); music = ac.createGain(); music.gain.value = 0.4; music.connect(duck); sfxBus = ac.createGain(); sfxBus.gain.value = 1.4; sfxBus.connect(master); voices = ac.createGain(); voices.gain.value = 1.35; voices.connect(master);
      const n = ac.sampleRate * 1.6, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = 0.32; verb.connect(vg); vg.connect(duck);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume(); return true;
  } catch (e) { console.warn('no sound', e); return false; }
}
export const suspend = () => { if (ac && ac.state === 'running') ac.suspend(); };
export const resume = () => { if (ac && ac.state !== 'running') ac.resume(); };
// for the sounds of a place (ambience.js): where to play them and whether the child wants sound at all
export const ears = () => ac && ac.state === 'running' ? { ac, out: duck, noise: noiseBuf, on: on('sound') } : null;
export const now = () => ac ? ac.currentTime : 0;
export const ready = () => !!ac && ac.state === 'running';
export const inside = () => ac && { ac, voices }; // for the iPad check, which listens to the speaking voices

// ---------- voices ----------
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function env(t, a, d, v, out, s = 0, hold = 0) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a); if (hold) g.gain.setValueAtTime(Math.max(v * (s || 1), 0.0002), t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d); g.connect(out); return g; }
function osc(type, f, t, len, g, det = 0) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det; o.connect(g); o.start(t); o.stop(t + len + 0.05); return o; }
function hiss(t, len, v, f0, f1, q, out, type = 'bandpass') { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); const g = env(t, Math.min(0.01, len / 4), len, v, out); s.connect(f); f.connect(g); s.start(t, Math.random() * 0.8); s.stop(t + len + 0.05); }
const INST = {
  marimba(m, t, len, v, o) { const f = mtof(m); osc('sine', f, t, 0.7, env(t, 0.003, 0.55, v, o)); osc('sine', f * 3.93, t, 0.2, env(t, 0.002, 0.09, v * 0.35, o)); osc('sine', f * 9.2, t, 0.1, env(t, 0.001, 0.03, v * 0.12, o)); },
  kalimba(m, t, len, v, o) { const f = mtof(m); osc('triangle', f, t, 1.2, env(t, 0.004, 1.0, v * 0.8, o)); osc('sine', f * 5.4, t, 0.2, env(t, 0.002, 0.12, v * 0.2, o)); osc('sine', f * 2, t, 0.6, env(t, 0.004, 0.4, v * 0.25, o)); },
  pluck(m, t, len, v, o) { const f = mtof(m), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.25); lp.Q.value = 1; lp.connect(env(t, 0.003, 0.42, v * 0.75, o)); osc('sawtooth', f, t, 0.5, lp, -4); osc('triangle', f, t, 0.5, lp, 5); },
  twang(m, t, len, v, o) { const f = mtof(m), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 9, t); lp.frequency.exponentialRampToValueAtTime(f * 2, t + 0.5); lp.Q.value = 5; lp.connect(env(t, 0.003, 0.8, v * 0.5, o)); const a = osc('sawtooth', f * 0.985, t, 0.9, lp); a.frequency.exponentialRampToValueAtTime(f, t + 0.05); },
  steel(m, t, len, v, o) { const f = mtof(m); osc('sine', f, t, 0.9, env(t, 0.004, 0.6, v * 0.8, o)); osc('sine', f * 2.003, t, 0.7, env(t, 0.012, 0.4, v * 0.45, o)); osc('sine', f * 3.01, t, 0.4, env(t, 0.006, 0.2, v * 0.22, o)); },
  flute(m, t, len, v, o) { const f = mtof(m), g = env(t, 0.06, 0.18, v * 0.7, o, 0.9, Math.max(0.05, len - 0.12)), a = osc('sine', f, t, len + 0.3, g), l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.008, t + 0.35); l.connect(lg); lg.connect(a.frequency); l.start(t); l.stop(t + len + 0.35); osc('triangle', f * 2, t, len + 0.3, env(t, 0.08, 0.15, v * 0.09, o, 1, Math.max(0.05, len - 0.12))); },
  bell(m, t, len, v, o) { const f = mtof(m); [[1, 1, 1.6], [2.76, 0.34, 0.8], [5.4, 0.16, 0.4]].forEach(([k, a, d]) => osc('sine', f * k, t, d + 0.2, env(t, 0.003, d, v * a * 0.75, o))); },
  bass(m, t, len, v, o) { const f = mtof(m), g = env(t, 0.008, 0.16, v, o, 0.8, Math.max(0.05, len - 0.1)); osc('triangle', f, t, len + 0.2, g); osc('sine', f, t, len + 0.2, g); },
  pad(m, t, len, v, o) { const f = mtof(m), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(env(t, 0.5, 0.9, v * 0.28, o, 1, Math.max(0.1, len - 0.5))); osc('sawtooth', f, t, len + 1, lp, -7); osc('sawtooth', f, t, len + 1, lp, 7); },
  lead(m, t, len, v, o) { const f = mtof(m), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f * 5; lp.connect(env(t, 0.008, 0.12, v * 0.36, o, 0.8, Math.max(0.04, len - 0.1))); osc('square', f, t, len + 0.2, lp, -5); osc('sawtooth', f, t, len + 0.2, lp, 6); },
  kick(m, t, len, v, o) { const a = osc('sine', 130, t, 0.2, env(t, 0.002, 0.17, v * 1.2, o)); a.frequency.exponentialRampToValueAtTime(42, t + 0.12); },
  snare(m, t, len, v, o) { hiss(t, 0.13, v * 0.6, 2200, 1400, 0.7, o); osc('triangle', 190, t, 0.1, env(t, 0.001, 0.07, v * 0.5, o)); },
  hat(m, t, len, v, o) { hiss(t, 0.04, v * 0.32, 9000, 8000, 0.8, o, 'highpass'); },
  shaker(m, t, len, v, o) { hiss(t, 0.06, v * 0.24, 6500, 7500, 1.2, o); },
  rim(m, t, len, v, o) { osc('triangle', 820, t, 0.05, env(t, 0.001, 0.035, v * 0.5, o)); hiss(t, 0.02, v * 0.25, 3000, 2500, 1, o); },
  clap(m, t, len, v, o) { [0, 0.012, 0.026].forEach(d => hiss(t + d, 0.07, v * 0.4, 1500, 1200, 1.1, o)); },
};

// ---------- songs ----------
// Melodies are in scale steps, one token per eighth note: 1-7, ' up an octave, , down, - holds, . rests.
const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10] };
const SONGS = {
  green: { bpm: 104, key: 67, scale: 'major', chords: [1, 5, 6, 4, 1, 5, 4, 5], lead: 'marimba', comp: 'pluck', style: 'uke',
    a: "3 . 5 . 1' - 7 . | 5 . 2 . 5 - . . | 6 . 7 1' 7 . 6 . | 5 - 4 . 6 - . . | 3 . 5 . 1' - 2' . | 7 . 5 . 2 - . . | 4 . 6 . 1' . 6 . | 5 - 7 - 2' . . .", b: "1' . 1' 7 6 . 5 . | 7 . 7 6 5 . 2 . | 6 . 5 . 3 . 6 - | 4 . 3 . 4 5 6 . | 1' . 1' 2' 3' . 1' . | 2' . 7 . 5 - . . | 6 . 6 . 4 . 6 . | 5 . 6 . 7 . . ." },
  woods: { bpm: 84, key: 62, scale: 'dorian', chords: [1, 4, 1, 7, 3, 4, 7, 1], lead: 'flute', comp: 'kalimba', style: 'arp', pad: true,
    a: "5 - - . 4 3 1 - | 4 - - 6 5 - . . | 3 . 4 5 1' - - . | 7 - 5 . 4 - . . | 3 - 5 - 7 - 5 . | 6 - - 5 4 - . . | 2 . 4 . 7 - 6 5 | 1 - - - . . . .", b: "1' - - 7 5 - . . | 6 - 4 - 1' - . . | 7 5 4 5 3 - . . | 2 - 4 - 7 - . . | 5 - 7 - 3' - 2' . | 1' - 6 - 4 - . . | 7 - 6 5 4 2 - . | 1 - - - . . . ." },
  beach: { bpm: 112, key: 60, scale: 'major', chords: [1, 6, 4, 5, 1, 6, 2, 5], lead: 'steel', comp: 'pluck', style: 'bossa',
    a: "5 . 3' . 2' 1' . 5 | . 6 . 1' - . 6 . | 4 . 6 . 1' . 2' 1' | . 7 . 5 - . . . | 5 . 3' . 2' 1' . 5 | . 6 1' 3' - . 1' . | 2' . 1' . 6 . 4 . | 5 - 7 . 1' . . .", b: "3' . 3' . 2' . 1' . | 6 . 6 1' - . . . | 4 . 5 6 . 1' . 6 | 5 - . 2' . 7 . . | 3' . 4' . 3' . 1' . | 6 . 1' . 3' - . . | 4' . 3' 2' . 1' 6 . | 7 . 2' . 5 . . ." },
  canyon: { bpm: 96, key: 64, scale: 'mixo', chords: [1, 7, 4, 1, 1, 7, 4, 5], lead: 'twang', comp: 'pluck', style: 'trot',
    a: "1 . 3 5 . 5 6 5 | 4 . 2 . 7, . . . | 1' . 6 . 4 . 6 . | 5 - 3 . 1 . . . | 1 . 3 5 . 1' 7 6 | 7 . 5 . 4 2 . . | 4 . 6 . 1' . 2' 1' | 5 - - . . . . .", b: "5 . 5 6 1' . 6 5 | 7 . 7 6 5 . 4 . | 6 . 1' . 6 5 4 . | 3 . 5 . 1 . . . | 3' . 2' 1' 6 . 5 . | 4 . 5 . 7 . 5 . | 6 . 4 . 1' . 6 . | 5 . 7 . 2' . . ." },
  peak: { bpm: 80, key: 65, scale: 'lydian', chords: [1, 2, 6, 3, 4, 1, 2, 5], lead: 'bell', comp: 'kalimba', style: 'arp', pad: true,
    a: "5 . 1' . 3' - . . | 2' . 6 . 4 - . . | 1' . 7 . 6 - 3 . | 5 - - . . . . . | 6 . 1' . 4' - 3' . | 1' . 5 . 3 - . . | 2' . 4 . 6 - 5 . | 7 - - . 2' . . .", b: "3' . 2' . 1' . 5 . | 6 . 4 . 2' - . . | 3' . 1' . 6 - . . | 7 . 5 . 3 - . . | 4 . 6 . 1' . 3' . | 5' - 3' . 1' - . . | 2' . 1' . 6 . 4 . | 5 - - . . . . ." },
  home: { bpm: 76, key: 63, scale: 'major', chords: [1, 6, 4, 5, 3, 6, 2, 5], lead: 'kalimba', comp: 'marimba', style: 'arp',
    a: "3 - 5 . 1' - 5 . | 6 - . 5 3 - . . | 4 - 6 . 1' - 6 . | 5 - - . . . . . | 5 - 7 . 2' - 7 . | 1' - . 6 3 - . . | 4 . 5 . 6 . 4 . | 5 - 2 . . . . .", b: "1' - . 2' 3' - 1' . | 6 - . 1' 6 - . . | 6 . 5 . 4 . 6 . | 5 - 2' - 7 . . . | 7 - . 5 3 - . . | 1' - . 7 6 - . . | 2 . 4 . 6 . 1' . | 7 - 5 . . . . ." },
  race: { bpm: 138, key: 62, scale: 'major', chords: [1, 5, 6, 4, 1, 5, 4, 5], lead: 'lead', comp: 'pluck', style: 'drive',
    a: "1' . 1' 5 . 3 5 . | 7 . 7 5 . 2 5 . | 1' . 1' 6 . 3 6 . | 6 . 5 . 4 . 5 6 | 1' . 1' 5 . 3' 1' . | 2' . 7 . 5 . 7 2' | 1' . 6 . 4 . 6 1' | 7 . 2' . 5 . . .", b: "3' - 2' 1' . 5 . . | 2' - 1' 7 . 5 . . | 1' - 7 6 . 3 . . | 4 5 6 1' . 6 . . | 3' - 2' 1' . 5 1' . | 2' - 7 5 . 7 2' . | 4' . 3' . 1' . 6 . | 7 . 2' . 5' . . ." },
  dance1: { bpm: 112, key: 60, scale: 'major', chords: [1, 1, 4, 5, 6, 3, 4, 5], lead: 'lead', comp: 'pluck', style: 'disco',
    a: "5 . 5 6 1' . 1' . | 3' . 2' . 1' . . . | 6 . 6 1' 4' . 3' . | 2' . . . 5 . . . | 3' . 3' 2' 1' . 6 . | 7 . 5 . 3 . . . | 4 . 6 . 1' . 2' . | 7 . 2' . 5' . . .", b: "1' 1' . 1' 5 . 5 . | 3' 3' . 3' 1' . . . | 4' . 3' . 1' . 6 . | 5 . 7 . 2' . . . | 6 . 1' . 3' . 1' . | 7 . 5 . 3 . 5 . | 6 . 4 . 6 . 1' . | 2' . 7 . 1' . . ." },
  dance2: { bpm: 126, key: 57, scale: 'minor', chords: [1, 6, 3, 7, 1, 6, 4, 5], lead: 'lead', comp: 'marimba', style: 'disco',
    a: "1' . 7 5 . 5 . . | 6 . 5 3 . 1 . . | 5 . 3 5 7 . 5 . | 4 . 2 . 7, . . . | 1' . 7 5 . 1' . . | 3' . 2' 1' . 6 . . | 4' . 3' . 1' . 6 . | 5 . 7 . 2' . . .", b: "5' . 3' . 1' . 3' . | 6 . 1' . 3' - . . | 5 . 7 . 3' . 2' . | 2' . 7 . 4 . . . | 1' 2' 3' . 5' . 3' . | 1' . 6 . 3 . 6 . | 4 . 6 . 1' . 4' . | 5' . 2' . 7 . . ." },
  dance3: { bpm: 96, key: 65, scale: 'mixo', chords: [1, 4, 1, 5, 4, 1, 7, 5], lead: 'steel', comp: 'pluck', style: 'bossa',
    a: "5 . 1' . 3' . 1' . | 6 . 4 . 1' - . . | 5 . 3 . 1' . 5 . | 2' . 7 . 5 - . . | 4' . 3' . 1' . 6 . | 5 . 3' . 1' - . . | 7 . 6 . 4 . 2 . | 5 . . . 7 . . .", b: "3' . 3' . 5' . 3' . | 4' . 1' . 6 - . . | 1' . 3' . 5' . 3' . | 2' . 5 . 7 - . . | 6 . 1' . 4' . 1' . | 3' . 5 . 1' - . . | 2' . 7 . 4 . 7 . | 2' . 7 . 5 . . ." },
  // the Drift: Oona's song, which starts as a hum and grows with every part that comes home (see layers below)
  drift: { bpm: 84, key: 62, scale: 'major', chords: [1, 6, 4, 5, 3, 6, 4, 1], lead: 'flute', comp: 'kalimba', style: 'drift',
    a: "5 - - 3' 2' - 1' . | 6 - - . 5 - . . | 4 - 6 - 1' - 2' 1' | 7 - 5 - 2 - . . | 5 - - 5' 3' - 2' . | 1' - - . 6 - . . | 4' - 3' - 1' - 6 . | 1' - - - . . . .", b: "3' - 5' - 3' - 2' . | 1' - 6 - . . . . | 6 - 1' - 4' - 3' . | 2' - - . 7 - . . | 7 - 3' - 5' - 3' . | 1' - 3' - 6 - . . | 4' - 6' - 4' - 1' . | 3' - 2' - 1' - . ." },
  spark: { bpm: 132, key: 64, scale: 'dorian', chords: [1, 7, 4, 1, 3, 7, 4, 5], lead: 'marimba', comp: 'pluck', style: 'drive',
    a: "1 . 5 . 1' . 7 5 | 4 . 7 . 2' . . . | 1' . 6 . 4 . 6 . | 5 . 3 . 1 . . . | 3 . 5 . 7 . 1' 7 | 2' . 7 . 4 . . . | 6 . 1' . 2' 1' 6 . | 5 . 7 . 5 . . .", b: "5' . 3' . 1' . 5 . | 4' . 2' . 7 . . . | 4' 3' 1' . 6 . 1' . | 3' . 1' . 5 . . . | 5' . 3' . 7 . 3' . | 2' . 4' . 2' . . . | 1' . 6 . 4 . 6 1' | 2' . 7 . 5 . . ." },
  meadow: { bpm: 100, key: 65, scale: 'major', chords: [1, 4, 1, 5, 6, 4, 2, 5], lead: 'flute', comp: 'pluck', style: 'uke',
    a: "3 . 5 . 6 5 3 . | 4 . 6 . 1' - . . | 5 . 3 . 1 . 3 . | 2 - - . 5 - . . | 6 . 1' . 3' . 2' 1' | 6 . 4 . 6 - . . | 4 . 6 . 2' . 1' . | 7 - 5 - . . . .", b: "1' . 1' . 5 . 5 . | 6 . 6 . 4 . . . | 3' . 2' . 1' . 5 . | 7 . 2' . 5 - . . | 3' . 1' . 6 . 1' . | 4' . 3' . 1' - . . | 2' . 1' . 6 . 4 . | 5 . 6 . 7 . . ." },
  ticktock: { bpm: 120, key: 60, scale: 'mixo', chords: [1, 1, 4, 4, 7, 4, 1, 5], lead: 'kalimba', comp: 'marimba', style: 'trot',
    a: "1' . 5 . 1' . 5 . | 3' . 1' . 5 . . . | 1' . 6 . 1' . 6 . | 4' . 1' . 6 . . . | 2' . 7 . 4 . 7 . | 1' . 6 . 4 . . . | 1 3 5 1' 3' . 1' . | 2' . 7 . 5 . . .", b: "5' . 3' . 1' . 3' . | 5' . 5' . 3' . . . | 6' . 4' . 1' . 4' . | 6' . 6' . 4' . . . | 4' . 2' . 7 . 2' . | 4' . 1' . 6 . . . | 3' . 5' . 3' . 1' . | 2' . 5 . 7 . . ." },
  oona: { bpm: 112, key: 62, scale: 'major', chords: [1, 5, 6, 4, 1, 5, 4, 5], lead: 'lead', comp: 'pluck', style: 'disco', pad: true,
    a: "5 - 3' - 2' . 1' . | 7 - 5 - . . . . | 6 - 3' - 2' . 1' . | 6 - 4 - . . 5 6 | 5 - 3' - 5' . 3' . | 2' - 7 - 5 . 7 . | 4' . 3' . 1' . 6 . | 7 - 2' - . . . .", b: "3' . 3' 5' - . 3' . | 2' . 2' 5' - . 2' . | 1' . 1' 3' - . 6' . | 4' . 3' 1' - . . . | 5' . 3' . 1' . 5 . | 7 . 2' . 5' - . . | 6' . 4' . 1' . 4' . | 5' - 2' - 7 . . ." },
};
const parse = s => { const o = []; s.replace(/\|/g, ' ').trim().split(/\s+/).forEach(k => { if (k === '-') { const l = o[o.length - 1]; if (l) { let i = o.length - 1; while (i >= 0 && !o[i].d) i--; if (i >= 0) o[i].len++; } o.push({}); } else if (k === '.') o.push({}); else o.push({ d: parseInt(k, 10), oct: (k.match(/'/g) || []).length - (k.match(/,/g) || []).length, len: 1 }); }); return o; };
Object.values(SONGS).forEach(s => { s.pa = parse(s.a); s.pb = parse(s.b); });
export const songInfo = n => SONGS[n], songNames = () => Object.keys(SONGS);
const note = (s, d, oct = 0) => { const sc = SCALE[s.scale], i = d - 1; return s.key + 12 * (oct + Math.floor(i / 7)) + sc[((i % 7) + 7) % 7]; };
let song = null, songName = '', step = 0, nextT = 0, timer = 0, songStart = 0, songOut = null, lastWant = '';
function schedule() {
  if (!song || !ac || ac.state !== 'running') return; const E8 = 30 / song.bpm;
  if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.18) { playStep(song, step, nextT, E8); step++; nextT += E8 * (song.style === 'trot' || song.style === 'uke' ? (step % 2 ? 1.12 : 0.88) : 1); }
}
function playStep(s, n, t, E8) {
  const loop = Math.floor(n / 64), k = n % 64, bar = Math.floor(k / 8), e = k % 8, c = s.chords[bar], o = songOut, part = loop % 4 === 1 || loop % 4 === 3 ? s.pb : s.pa, quiet = loop % 8 === 7, h = 0.02 * Math.random();
  if (s.style === 'drift') { drifting(s, part[k], c, bar, e, t, E8, o, loop); return; }
  const m = part[k]; if (m && m.d && !(quiet && bar < 4)) { INST[s.lead](note(s, m.d, m.oct), t, m.len * E8 * 0.95, (e % 4 === 0 ? 0.2 : 0.16) + h, o); if (s.lead !== 'lead') INST[s.lead](note(s, m.d, m.oct), t, m.len * E8 * 0.9, 0.05, verb); }
  const tri = [c, c + 2, c + 4], low = note(s, c, -2), I = INST[s.comp];
  if (s.pad && e === 0) tri.forEach(d => INST.pad(note(s, d, -1), t, E8 * 8, 0.15, o));
  if (s.style === 'uke') { if (e === 0 || e === 4) INST.bass(low + (e === 4 ? 7 : 0), t, E8 * 1.6, 0.22, o); if ([0, 3, 4, 6].includes(e)) tri.forEach((d, i) => I(note(s, d), t + i * 0.012, E8, 0.055, o)); if (e % 2) INST.shaker(0, t, 0, 0.35, o); if (e === 4) INST.rim(0, t, 0, 0.2, o); if (e === 0) INST.kick(0, t, 0, 0.16, o); }
  if (s.style === 'arp') { const ord = [0, 1, 2, 1, 3, 1, 2, 1][e]; I(note(s, [c, c + 2, c + 4, c + 7][ord], -0), t, E8 * 2, 0.085 + h, o); I(note(s, [c, c + 2, c + 4, c + 7][ord]), t, E8, 0.02, verb); if (e === 0) INST.bass(low, t, E8 * 3.4, 0.2, o); if (e === 5) INST.bass(low + 7, t, E8 * 1.5, 0.12, o); if (e === 4 && loop % 2) INST.rim(0, t, 0, 0.12, o); }
  if (s.style === 'bossa') { if ([0, 3, 4, 7].includes(e)) INST.bass(low + (e >= 4 ? 7 : 0), t, E8 * 1.1, 0.22, o); if ([0, 2, 5, 7].includes(e)) tri.forEach((d, i) => I(note(s, d), t + i * 0.006, E8, 0.05, o)); INST.shaker(0, t, 0, e % 2 ? 0.5 : 0.28, o); if ([0, 3, 6].includes(e) && bar % 2 === 0 || [2, 4].includes(e) && bar % 2) INST.rim(0, t, 0, 0.26, o); if (e === 0) INST.kick(0, t, 0, 0.2, o); }
  if (s.style === 'trot') { if (e % 2 === 0) INST.bass(low + (e % 4 ? 7 : 0), t, E8 * 0.9, 0.22, o); if (e % 2) tri.forEach((d, i) => I(note(s, d), t + i * 0.008, E8 * 0.6, 0.055, o)); if (e === 0 || e === 4) INST.kick(0, t, 0, 0.2, o); INST.shaker(0, t, 0, e % 2 ? 0.4 : 0.2, o); if (e === 2 || e === 6) INST.rim(0, t, 0, 0.22, o); }
  if (s.style === 'drive' || s.style === 'disco') { if (e % 2 === 0) INST.kick(0, t, 0, s.style === 'disco' ? 0.42 : 0.3, o); INST.bass(low + (e % 2 ? 12 : 0), t, E8 * 0.8, 0.24, o); if (e === 2 || e === 6) INST[s.style === 'disco' ? 'clap' : 'snare'](0, t, 0, 0.3, o); INST.hat(0, t, 0, e % 2 ? 0.55 : 0.25, o); if ([1, 3, 6].includes(e)) tri.forEach(d => I(note(s, d), t, E8 * 0.6, 0.05, o)); }
}
// Oona's song has five parts: lamps (kalimba), fluffles (hum), flowers (bells), clock (tick and bass), your tune (the melody)
let lay = []; export const layers = l => { lay = l; };
function drifting(s, m, c, bar, e, t, E8, o, loop) {
  const tri = [c, c + 2, c + 4], low = note(s, c, -2), has = i => lay.includes(i); if (e === 0) tri.forEach(d => INST.pad(note(s, d, -1), t, E8 * 8, 0.17, o));
  if (has(0)) { const n = note(s, [c, c + 2, c + 4, c + 7][[0, 1, 2, 3, 2, 1, 2, 1][e]]); INST.kalimba(n, t, E8 * 2, 0.08, o); INST.kalimba(n, t, E8, 0.025, verb); }
  if (has(1) && (e === 0 || e === 4)) INST.flute(note(s, e ? c + 4 : c + 2, 0), t, E8 * 3.4, 0.05, o);
  if (has(2) && [2, 6].includes(e) && (bar + loop) % 2 === 0) { INST.bell(note(s, c + (e === 2 ? 4 : 2), 1), t, 1, 0.05, o); INST.bell(note(s, c + (e === 2 ? 4 : 2), 1), t, 1, 0.03, verb); }
  if (has(3)) { if (e === 0 || e === 5) INST.bass(low + (e ? 7 : 0), t, E8 * 2.4, 0.19, o); INST.shaker(0, t, 0, e % 2 ? 0.34 : 0.16, o); if (e === 2 || e === 6) INST.rim(0, t, 0, 0.14, o); }
  if (m && m.d && (has(4) || (loop % 4 === 0 && lay.length < 1 && bar < 2))) { INST.flute(note(s, m.d, m.oct), t, m.len * E8 * 0.95, 0.13, o); INST.flute(note(s, m.d, m.oct), t, m.len * E8 * 0.9, 0.05, verb); }
}
// one note on any instrument, a moment from now: the tune maker plays its own songs with this
export function strike(inst, midi, v = 0.2, delay = 0, len = 0.3) { P(inst, midi, v, delay, len); }
export function playSong(name, restart) {
  lastWant = name || ''; const want = name && on('music') && ac ? name : ''; if (want === songName && !restart) return;
  if (songOut && ac) { const g = songOut; g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.35); setTimeout(() => g.disconnect(), 2500); }
  songName = want; song = want ? SONGS[want] : null; if (!song) { clearInterval(timer); timer = 0; return; }
  songOut = ac.createGain(); songOut.gain.setValueAtTime(0.0001, ac.currentTime); songOut.gain.linearRampToValueAtTime(1, ac.currentTime + (restart ? 0.02 : 1.2)); songOut.connect(music); step = 0; nextT = ac.currentTime + 0.12; songStart = nextT; if (!timer) timer = setInterval(schedule, 40); schedule();
}
export const refreshMusic = () => { const w = lastWant; songName = songName && !on('music') ? '*' : songName; playSong(w); };
export const songTime = () => ac ? ac.currentTime - songStart : 0;
export function quiet(level, secs = 0.2) { if (duck) duck.gain.setTargetAtTime(level, ac.currentTime, secs); }

// ---------- effects ----------
function T(f1, f2, len, type = 'sine', v = 0.12, d = 0) { if (!on('sound') || !ac) return; const t = ac.currentTime + d, o = osc(type, f1, t, len, env(t, Math.min(0.012, len / 4), len, v, sfxBus)); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len); }
function N(len, v, f0, f1, q = 1, d = 0, type) { if (!on('sound') || !ac) return; hiss(ac.currentTime + d, len, v, f0, f1, q, sfxBus, type); }
function P(inst, m, v = 0.18, d = 0, len = 0.3) { if (!on('sound') || !ac) return; INST[inst](m, ac.currentTime + d, len, v, sfxBus); INST[inst](m, ac.currentTime + d, len, v * 0.3, verb); }
const rnd = (a, b) => a + Math.random() * (b - a);
let heartN = 0, heartT = 0;
export const sfx = {
  tap: () => T(620, 880, 0.06, 'sine', 0.1), back: () => T(700, 460, 0.08, 'sine', 0.09), open: () => { T(380, 760, 0.12, 'sine', 0.09); P('marimba', 79, 0.08, 0.05); }, close: () => T(640, 340, 0.12, 'sine', 0.08),
  step: s => s === 'sand' ? N(0.09, 0.05, 900, 500, 0.7) : s === 'snow' ? N(0.1, 0.07, 2600, 1400, 0.9) : s === 'wood' ? (T(rnd(170, 200), 110, 0.06, 'triangle', 0.09), N(0.03, 0.03, 1400, 900)) : s === 'water' ? N(0.13, 0.07, 700, 1600, 1.4) : s === 'rock' ? N(0.045, 0.06, 1500, 900, 1.5) : N(0.07, 0.045, 1200, 700, 0.8),
  jump: () => T(300, 640, 0.15, 'triangle', 0.11), jump2: () => { T(440, 1050, 0.18, 'triangle', 0.11); N(0.16, 0.04, 1500, 3500); }, land: () => { T(170, 80, 0.09, 'sine', 0.14); N(0.08, 0.05, 700, 300); }, boing: (k = 1) => { T(170 * k, 760 * k, 0.22, 'sine', 0.16); T(760 * k, 380 * k, 0.2, 'sine', 0.08, 0.18); }, glide: () => { N(0.3, 0.09, 500, 1900, 0.8); T(420, 700, 0.2, 'sine', 0.05); },
  splash: (k = 1) => { N(0.4, 0.2 * k, 500, 2600, 0.7); N(0.6, 0.09 * k, 2500, 700, 0.8, 0.08); [0, 0.07, 0.15].forEach(d => T(rnd(400, 800), rnd(1000, 1700), 0.07, 'sine', 0.05 * k, d + 0.1)); },
  heart: () => { const t = performance.now(); heartN = t - heartT < 900 ? Math.min(heartN + 1, 9) : 0; heartT = t; P('marimba', 76 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][heartN], 0.17); },
  star: () => { [67, 72, 76, 79, 84].forEach((m, i) => P('bell', m, 0.13, i * 0.085)); [60, 64, 67].forEach(m => P('pluck', m, 0.1, 0.42, 0.6)); P('bell', 91, 0.1, 0.5); }, sparkle: () => [88, 91, 95, 100].forEach((m, i) => P('bell', m, 0.045, i * 0.05)), chime: () => { P('bell', 84, 0.12); P('bell', 88, 0.1, 0.1); }, good: () => { P('marimba', 79, 0.2); P('marimba', 84, 0.2, 0.09); }, no: () => { T(310, 260, 0.14, 'sine', 0.1); T(250, 215, 0.2, 'sine', 0.1, 0.13); },
  yay: () => { [72, 76, 79, 84].forEach((m, i) => P('marimba', m, 0.2, i * 0.08)); P('bell', 96, 0.07, 0.34); }, fanfare: () => { [[67, 0], [67, 0.12], [67, 0.24], [72, 0.36], [76, 0.6], [79, 0.84], [84, 1.08]].forEach(([m, d]) => { P('lead', m, 0.26, d, 0.2); P('bell', m + 12, 0.05, d); }); [60, 64, 67, 72].forEach(m => P('pluck', m, 0.12, 1.08, 0.8)); [0.36, 0.6, 0.84, 1.08].forEach(d => { if (on('sound') && ac) INST.kick(0, ac.currentTime + d, 0, 0.35, sfxBus); }); },
  pop: (k = 1) => { T(420 * k, 1100 * k, 0.055, 'sine', 0.15); N(0.03, 0.05, 3000, 1500); }, rustle: () => { N(0.22, 0.09, 2600, 1500, 0.8); N(0.16, 0.06, 3600, 2200, 0.8, 0.1); }, kick: () => { T(190, 70, 0.12, 'sine', 0.24); N(0.05, 0.12, 1100, 500); }, whistle: () => { T(2300, 2500, 0.12, 'square', 0.035); T(2350, 2300, 0.3, 'square', 0.035, 0.16); }, tick: () => P('marimba', 84, 0.14), go: () => { P('lead', 79, 0.3, 0, 0.35); P('bell', 91, 0.12); }, ring: i => P('bell', 76 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][i % 11], 0.16),
  munch: () => [0, 0.16, 0.32].forEach(d => { N(0.06, 0.12, 1500, 800, 1.5, d); T(230, 160, 0.06, 'triangle', 0.08, d); }), scrub: () => { T(rnd(900, 1300), rnd(1400, 1900), 0.05, 'sine', 0.045); }, brush: () => N(0.1, 0.05, 3500, 2500, 1), dig: () => { N(0.12, 0.13, 800, 400, 0.8); T(140, 90, 0.08, 'triangle', 0.1); }, water: () => { for (let i = 0; i < 6; i++) T(rnd(700, 1300), rnd(1300, 2100), 0.05, 'sine', 0.04, i * 0.06); }, grow: () => T(260, 1050, 0.4, 'triangle', 0.09), buy: () => { P('bell', 88, 0.12); P('bell', 95, 0.12, 0.08); N(0.05, 0.05, 6000, 4000, 1, 0.02); }, bell: () => { P('bell', 72, 0.22); P('bell', 79, 0.08, 0.02); }, shutter: () => { N(0.04, 0.2, 3000, 1500); N(0.06, 0.13, 1500, 2500, 1, 0.09); }, page: () => N(0.16, 0.07, 1800, 4200, 0.7), door: () => { T(150, 230, 0.18, 'triangle', 0.09); N(0.05, 0.07, 700, 400, 1, 0.17); }, whoosh: () => N(0.32, 0.13, 400, 2600, 0.7), firework: () => { T(400, 1500, 0.5, 'sine', 0.03); N(0.5, 0.17, 1800, 300, 0.6, 0.52); [0, 0.05, 0.1, 0.16].forEach(d => T(rnd(1200, 2600), rnd(600, 1000), 0.18, 'triangle', 0.03, 0.56 + d)); }, giggle: () => [0, 0.09, 0.18, 0.27].forEach((d, i) => T(680 + (i % 2) * 170, 940 + (i % 2) * 170, 0.08, 'triangle', 0.1, d)), choo: () => { N(0.35, 0.2, 2200, 700, 0.6); T(700, 180, 0.28, 'sawtooth', 0.05); }, hic: () => T(260, 780, 0.1, 'triangle', 0.13), toot: () => [0, 0.09, 0.18, 0.27].forEach((d, i) => T(150 - i * 8 + (i % 2) * 30, 80, 0.11, 'sawtooth', 0.09, d)), glug: () => [0, 0.09, 0.19].forEach((d, i) => T(260 + i * 60, 520 + i * 90, 0.1, 'sine', 0.09, d)), squeak: () => { T(1500, 2300, 0.07, 'square', 0.025); T(2300, 1700, 0.07, 'square', 0.02, 0.07); }, scratch: () => [0, 0.04, 0.08, 0.12].forEach((d, i) => T(i % 2 ? 340 : 280, i % 2 ? 250 : 330, 0.04, 'sawtooth', 0.03, d)),
  note: (i, inst = 'marimba') => P(inst, 60 + [0, 2, 4, 7, 9, 12, 14, 16][i % 8], 0.26, 0, 0.5),
  hit: q => P(q === 2 ? 'bell' : 'marimba', q === 2 ? 91 : 84, q === 2 ? 0.1 : 0.1),
  voice: sp => ({ cat: () => { T(620, 1080, 0.13, 'triangle', 0.13); T(1080, 470, 0.34, 'triangle', 0.12, 0.12); }, dog: () => [0, 0.2].forEach(d => { T(430, 170, 0.12, 'sawtooth', 0.09, d); N(0.05, 0.07, 900, 500, 1, d); }), bunny: () => [0, 0.11].forEach(d => T(1150, 1850, 0.08, 'sine', 0.1, d)), bird: () => [0, 0.11, 0.22].forEach((d, i) => { T(2100 + i * 200, 3000, 0.05, 'sine', 0.07, d); T(3000, 2400, 0.05, 'sine', 0.07, d + 0.05); }), bear: () => [0, 0.15, 0.3].forEach((d, i) => T(165 - i * 12, 100, 0.2, 'sawtooth', 0.08, d)), fox: () => [0, 0.17].forEach(d => T(600, 1500, 0.1, 'triangle', 0.13, d)) }[sp] || (() => {}))(),
  babble: (sp, i) => { const b = { cat: 520, dog: 330, bunny: 720, bird: 900, bear: 210, fox: 450 }[sp] || 450, f = b * rnd(0.86, 1.22) * (i % 5 === 0 ? 1.1 : 1); T(f, f * rnd(0.8, 1.25), 0.065, sp === 'bear' ? 'sawtooth' : 'triangle', sp === 'bear' ? 0.055 : 0.075); },
};
// held sounds: wind for gliding, snow for the sled
const loops = {};
export function loop(name, vol, pitch = 1) {
  if (!ac) return; let l = loops[name]; const want = on('sound') ? vol : 0;
  if (!l) { if (!want) return; const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = name === 'wind' ? 0.6 : 0.9; const g = ac.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(sfxBus); s.start(); l = loops[name] = { f, g }; }
  l.g.gain.setTargetAtTime(want, ac.currentTime, 0.12); l.f.frequency.setTargetAtTime((name === 'wind' ? 620 : 1500) * pitch, ac.currentTime, 0.12);
}

// ---------- the speaking voices ----------
let turn = 0, talking = [];
const stopTalk = () => { turn++; talking.forEach(n => { try { n.onended = null; n.stop(); } catch (e) { /* already over */ } }); talking = []; };
export const hush = () => { stopTalk(); quiet(1, 0.3); };
// who: the narrator, one of the ten friends, daddy or pet. key: the recording's own name when the words alone do not say which one.
// alt: other words to say when the line holds a name nobody recorded. Resolves with the length in seconds once it starts, or 0 for silence.
export async function speak(text, { who = 'narrator', key, alt } = {}) {
  stopTalk(); const mine = turn; if (!text || !on('voice') || !ac) { quiet(1, 0.3); return 0; }
  try {
    const l = await clips(ac, who, text, key) || (alt ? await clips(ac, who, alt) : null); if (!l) misses.push([who, key || text]); if (mine !== turn) return 0; if (!l || !on('voice') || ac.state !== 'running') { quiet(1, 0.3); return 0; }
    let t = ac.currentTime + 0.02; const t0 = t; talking = l.map((b, i) => { const n = ac.createBufferSource(); n.buffer = b; n.connect(voices); n.start(t); t += b.duration + (i < l.length - 1 ? 0.12 : 0); return n; }); quiet(0.32, 0.12); talking[talking.length - 1].onended = () => { if (mine === turn) { talking = []; quiet(1, 0.4); } }; said.push([who, key || text]); if (said.length > 400) said.shift(); return t - t0;
  } catch (e) { console.warn('voice', e); return 0; }
}
export const said = [], misses = []; // for the tests: what was heard, and what had no recording
export const canSay = (text, o = {}) => !!(find(o.who || 'narrator', text, o.key) || (o.alt && find(o.who || 'narrator', o.alt)));
