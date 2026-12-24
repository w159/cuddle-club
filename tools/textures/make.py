#!/usr/bin/env python3
"""Makes the pictures of matter in game/tex: grass, sand, rock, bark, wood, cloth and so on. Everything is worked out here from
noise and simple rules, nothing is photographed or copied, so there is no licence to keep.
  python3 tools/textures/make.py [names]     needs numpy and Pillow
For each kind there are two files: <name>.webp, its colours, and <name>-n.webp, four grey pictures side by side: how it slopes
to the right, how it slopes down, how rough it is, and how much light its hollows get."""
import sys, os, numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'game', 'tex'); N = 512
R = np.random.default_rng(7)

def spec(n, power=-1.6, lo=1, hi=None, sx=1.0, sy=1.0, seed=0):
    """noise that repeats: power is how fast the small waves fade, lo and hi the band; sx over 1 draws it out along x, sy along y"""
    r = np.random.default_rng(1000 + seed); f = np.fft.fftfreq(n) * n; fx, fy = np.meshgrid(f * sx, f * sy); k = np.hypot(fx, fy); k[0, 0] = 1
    a = k ** power * (k >= lo); a = a * (k <= hi) if hi else a; a[0, 0] = 0
    z = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * a).real; return (z - z.mean()) / z.std()
def unit(a, lo=1, hi=99): p, q = np.percentile(a, [lo, hi]); return np.clip((a - p) / (q - p), 0, 1)
def blur(a, s): n = a.shape[0]; f = np.fft.fftfreq(n); fx, fy = np.meshgrid(f, f); return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (fx ** 2 + fy ** 2))).real
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * (t[..., None] if np.ndim(b) == 1 or (hasattr(b, 'ndim') and b.ndim == 3) else t)
def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0
def warp(a, dx, dy): n = a.shape[0]; y, x = np.mgrid[0:n, 0:n]; X = x + dx; Y = y + dy; x0 = np.floor(X).astype(int); y0 = np.floor(Y).astype(int); u = X - x0; v = Y - y0; g = lambda i, j: a[(y0 + j) % n, (x0 + i) % n]; return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v
def cells(n, c, seed=0, jit=0.9, sx=1, sy=1):
    """distance to the nearest and second nearest of scattered points, and which one it is"""
    r = np.random.default_rng(seed); cx, cy = c * sx, c * sy; px = (np.arange(cx)[None] + 0.5 + (r.random((cy, cx)) - 0.5) * jit) / cx; py = (np.arange(cy)[:, None] + 0.5 + (r.random((cy, cx)) - 0.5) * jit) / cy; idn = r.random((cy, cx))
    y, x = (np.mgrid[0:n, 0:n] + 0.5) / n; a = np.full((n, n), 9.0); b = a.copy(); w = np.zeros((n, n)); ix = (x * cx).astype(int); iy = (y * cy).astype(int)
    for j in range(-2, 3):
        for i in range(-2, 3):
            X = ix + i; Y = iy + j; qx = px[Y % cy, X % cx] + np.floor(X / cx); qy = py[Y % cy, X % cx] + np.floor(Y / cy); d = np.hypot((qx - x) * cx, (qy - y) * cy); c1 = d < a; b = np.where(c1, a, np.minimum(b, d)); w = np.where(c1, idn[Y % cy, X % cx], w); a = np.where(c1, d, a)
    return a, b, w

def save(name, col, h, rough, bump=1.0, cav=6.0, norm=None):
    """col: n x n x 3 as the eye sees it (0..1), h: height (any size), bump: how steep, norm: for matter that is painted over, its mean becomes 1"""
    n = h.shape[0]; q = n // N; px = lambda a: a.reshape(N, q, N, q, -1).mean((1, 3)).squeeze() if q > 1 else a
    dx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * bump * n / 1024; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * bump * n / 1024; l = np.sqrt(dx * dx + dy * dy + 1); nx, ny = px(dx / l), px(dy / l)
    ao = np.clip(1 + (h - blur(h, cav * q)) / (h.std() * 2.6 + 1e-6) * 0.55, 0.25, 1); ao = px(ao); col = px(col); rough = px(np.broadcast_to(rough, h.shape).astype(float))
    if norm is not None: lin = col ** 2.0; lin = lin / lin.mean((0, 1)) * (1 / 3.0); col = np.sqrt(np.clip(lin, 0, 1)) if norm else np.sqrt(np.clip(lin.mean(2, keepdims=True).repeat(3, 2), 0, 1))
    os.makedirs(OUT, exist_ok=True); Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=80, method=6)
    four = np.block([[nx * 0.5 + 0.5, ny * 0.5 + 0.5], [rough, ao]]); g = (np.clip(four, 0, 1) * 255 + 0.5).astype(np.uint8); Image.fromarray(g).convert('RGB').save(f'{OUT}/{name}-n.webp', quality=78, method=6)
    print(name, os.path.getsize(f'{OUT}/{name}.webp') // 1024, os.path.getsize(f'{OUT}/{name}-n.webp') // 1024, 'KB', 'mean', (col ** 2).mean((0, 1)).round(3))

def strokes(n, count, length, width, seed, lean=1.0, stiff=0.5, up=(0, 0)):
    """blades seen from above: returns height, position along the blade (0..1), a number for each blade"""
    r = np.random.default_rng(seed); x, y = r.random(count) * n, r.random(count) * n; a = r.random(count) * 2 * np.pi; L = length * (0.6 + 0.8 * r.random(count)); W = width * (0.7 + 0.6 * r.random(count)); cu = (r.random(count) - 0.5) * 1.6; base = r.random(count) * stiff; ids = r.random(count)
    S = int(length * 1.5); t = np.linspace(0, 1, S)[None]; w = np.linspace(-1, 1, max(3, int(width * 3) | 1))
    ang = a[:, None] + cu[:, None] * t; dx = np.cumsum(np.cos(ang), 1) * L[:, None] / S * lean; dy = np.cumsum(np.sin(ang), 1) * L[:, None] / S * lean; H = np.full(n * n, -1.0); T = np.zeros(n * n); I = np.zeros(n * n); P = []
    z = base[:, None] + np.sin(np.minimum(t * 1.15, 1) * np.pi * 0.62) * (0.55 + 0.45 * ids[:, None])
    for q in w: k = W[:, None] * (1 - t ** 1.7) * q * 0.5; X = np.floor(x[:, None] + dx - np.sin(ang) * k).astype(int) % n; Y = np.floor(y[:, None] + dy + np.cos(ang) * k).astype(int) % n; P.append((Y * n + X, z - 0.10 * abs(q), np.broadcast_to(t, z.shape), np.broadcast_to(ids[:, None], z.shape)))
    idx = np.concatenate([p[0].ravel() for p in P]); zz = np.concatenate([p[1].ravel() for p in P]); o = np.argsort(zz, kind='stable'); idx = idx[o]; H[idx] = zz[o]; T[idx] = np.concatenate([p[2].ravel() for p in P])[o]; I[idx] = np.concatenate([p[3].ravel() for p in P])[o]; return H.reshape(n, n), T.reshape(n, n), I.reshape(n, n)

def grass():
    n = 1024; H, T, I = strokes(n, 15000, 70, 5.0, 3, stiff=0.6); soil = H < 0; H = np.where(soil, 0.0, H); c = mix(np.broadcast_to(rgb('#33451a'), (n, n, 3)), rgb('#86994a'), np.clip(T * 0.75 + (I - 0.5) * 0.5 + 0.12, 0, 1)); dry = step(0.86, 0.95, I); c = mix(c, rgb('#b3a669'), dry * 0.75); fresh = step(0.35, 0.05, I); c = mix(c, rgb('#5c8428'), fresh * 0.55); c = np.where(soil[..., None], rgb('#30291c'), c); c = c * (0.55 + 0.55 * unit(blur(H, 1.0)))[..., None]; save('grass', c, blur(H, 0.8) * 9, np.where(soil, 0.95, 0.62 + 0.2 * dry), 0.55, 5)
def litter():
    n = 1024; r = np.random.default_rng(5); base = spec(n, -1.2, 3, seed=5); H, T, I = strokes(n, 2600, 46, 26, 8, stiff=0.8); H2, T2, I2 = strokes(n, 5200, 60, 3, 9, stiff=0.5); soil = mix(np.broadcast_to(rgb('#33271a'), (n, n, 3)), rgb('#5b4630'), unit(base)); leaf = np.array([rgb(c) for c in ['#7a5a33', '#8e6a3a', '#5f4a2c', '#6f6a35', '#94753f', '#4f3f29']])[(I * 5.99).astype(int)]; vein = np.exp(-((T - 0.5) ** 2) * 3); leaf = leaf * (0.75 + 0.35 * vein)[..., None]; c = np.where((H > 0.25)[..., None], leaf, soil); nd = (H2 > np.maximum(H, 0.2)); c = np.where(nd[..., None], mix(np.broadcast_to(rgb('#6e5732'), (n, n, 3)), rgb('#8d7a45'), I2), c); mossy = step(0.55, 0.9, unit(spec(n, -1.7, 2, seed=6))); c = mix(c, rgb('#4e6428'), mossy * 0.65 * (0.6 + 0.4 * unit(spec(n, -0.5, 40, seed=7)))); h = np.maximum(np.maximum(H, H2), 0.1 * unit(base)) * 7 + base * 0.6 + mossy * unit(spec(n, -0.3, 60, seed=11)) * 2.4; c = c * (0.6 + 0.5 * unit(h))[..., None]; save('litter', c, blur(h, 0.9), 0.86, 0.6, 6)
def dirt():
    n = 1024; b = spec(n, -1.5, 2, seed=20); f = spec(n, -0.35, 60, seed=21); a, bb, w = cells(n, 26, 22, 1.0); size = 0.18 + 0.36 * w ** 2; peb = np.clip(1 - a / size, 0, 1) * (w > 0.42); ph = np.sqrt(np.clip(1 - (1 - peb) ** 2, 0, 1)) * size; a2, _, w2 = cells(n, 70, 23, 1.0); p2 = np.clip(1 - a2 / (0.2 + 0.25 * w2), 0, 1) * (w2 > 0.35); h = b * 1.6 + f * 0.5 + ph * 24 + np.sqrt(p2) * 3.2; c = mix(np.broadcast_to(rgb('#8f7450'), (n, n, 3)), rgb('#b99a6e'), unit(b + f * 0.25)); c = mix(c, rgb('#6e573a'), step(0.6, 0.95, unit(spec(n, -1.8, 2, seed=24))) * 0.5); sc = np.array([rgb(q) for q in ['#a59a8a', '#8b8176', '#b8a78c', '#77706a']])[(w * 97 % 4).astype(int)]; c = np.where((peb > 0.05)[..., None], sc * (0.8 + 0.25 * unit(f))[..., None], c); s2 = np.array([rgb(q) for q in ['#a3957f', '#7d7064', '#c4b08e']])[(w2 * 97 % 3).astype(int)]; c = np.where(((p2 > 0.1) & (peb <= 0.05))[..., None], s2, c); save('dirt', c, blur(h, 0.9), 0.9 - 0.18 * (peb > 0.05), 0.5, 7)
def sand():
    n = 1024; dx = spec(n, -2.2, 1, 8, seed=31) * 26; y, x = np.mgrid[0:n, 0:n] / n; ph = (y * 9 + dx / 260 + 0.35 * np.sin(2 * np.pi * x * 2 + dx / 40)) % 1.0; rp = np.where(ph < 0.68, ph / 0.68, (1 - ph) / 0.32); rp = blur(rp, 4) * (0.5 + 0.5 * unit(spec(n, -2, 1, 6, seed=32))); g = spec(n, -0.05, 90, seed=33); b = spec(n, -1.4, 3, seed=34); a, _, w = cells(n, 60, 35, 1.0); sh = np.clip(1 - a / 0.24, 0, 1) * (w > 0.93); h = rp * 9 + g * 0.42 + b * 0.8 + sh * 4; c = mix(np.broadcast_to(rgb('#c9ab7b'), (n, n, 3)), rgb('#ecd9b0'), np.clip(0.52 + rp * 0.22 + b * 0.07 + g * 0.13, 0, 1)); dk = step(1.7, 2.4, spec(n, 0, 120, seed=36)); c = mix(c, rgb('#8a6f50'), dk * 0.6); c = np.where((sh > 0.1)[..., None], rgb('#f3e6d3'), c); save('sand', c, h, 0.86, 0.62, 8)
def ridged(n, seed, lo=3): h = np.zeros((n, n)); a = 1.0; [h.__iadd__(a_ * (1 - np.abs(spec(n, -2.0, lo * 2 ** i, lo * 2 ** (i + 2), seed=seed + i)) / 2.2)) for i, a_ in enumerate([1, .55, .32, .2, .12])]; return h
def crack(n, c, seed, w=0.05, wob=14): a, b, i = cells(n, c, seed, 1.0); d = warp(b - a, spec(n, -1.7, 3, seed=seed + 50) * wob, spec(n, -1.7, 3, seed=seed + 51) * wob); return step(0, w, d), warp(i, spec(n, -1.7, 3, seed=seed + 50) * wob, spec(n, -1.7, 3, seed=seed + 51) * wob)
def rock():
    n = 1024; r1 = ridged(n, 40); k1, i1 = crack(n, 5, 41, 0.10, 26); k2, i2 = crack(n, 13, 43, 0.12, 16); f = spec(n, -0.7, 30, seed=45); tilt = warp(spec(n, -2.4, 1, 7, seed=46), i1 * 90, i1 * 60); h = r1 * 5 + (i1 - 0.5) * 7 + (i2 - 0.5) * 2.6 + tilt * 2.5 - (1 - k1) * 6 - (1 - k2) * 2.4 + f * 0.75; c = mix(np.broadcast_to(rgb('#6f6a64'), (n, n, 3)), rgb('#a8a198'), unit(r1 * 0.8 + f * 0.35 + (i1 - .5))); c = mix(c, rgb('#8d7a63'), step(0.55, 0.9, unit(spec(n, -1.7, 2, seed=47))) * 0.5); li = step(0.72, 0.9, unit(spec(n, -1.1, 5, seed=48))) * step(0.3, 0.7, unit(f)); c = mix(c, rgb('#9da27c'), li * 0.55); c = c * (0.52 + 0.48 * k1)[..., None] * (0.7 + 0.3 * k2)[..., None]; save('rock', c, blur(h, 0.8), 0.84 - 0.1 * unit(f), 0.62, 9)
def redrock():
    n = 1024; y, x = np.mgrid[0:n, 0:n] / n; wv = spec(n, -2.2, 1, 9, seed=60) * 0.018; L = np.zeros((n, n)); r = np.random.default_rng(61); lay = np.interp(np.arange(2048) / 2048, np.linspace(0, 1, 49), np.append(q := r.random(48), q[0])); lay2 = np.interp(np.arange(2048) / 2048, np.linspace(0, 1, 161), np.append(q := r.random(160), q[0])); at = lambda l: l[(((y + wv) % 1) * 2048).astype(int) % 2048]; a, b = at(lay), at(lay2); f = spec(n, -0.8, 18, sx=2.6, seed=62); k, i = crack(n, 7, 63, 0.09, 20); h = a * 11 + b * 5 + f * 1.1 + spec(n, -1.7, 3, seed=64) * 1.8 - (1 - k) * 4.5; c = mix(np.broadcast_to(rgb('#96492b'), (n, n, 3)), rgb('#d08e5c'), np.clip(a * 0.75 + b * 0.35 + f * 0.06 - 0.05, 0, 1)); c = mix(c, rgb('#e2b98b'), step(0.8, 0.95, b) * 0.55); c = c * (0.62 + 0.38 * k)[..., None]; save('redrock', c, blur(h, 0.9), 0.88, 0.62, 9)
def snow():
    n = 1024; b = spec(n, -2.3, 2, 40, seed=70); g = spec(n, -0.2, 70, seed=71); h = b * 5.5 + g * 0.42; c = mix(np.broadcast_to(rgb('#dfe7f0'), (n, n, 3)), rgb('#fbfcfd'), unit(b * 0.6 + g * 0.3)); save('snow', c, h, 0.62 + 0.12 * unit(g), 0.55, 10)
def wood():
    n = 1024; y, x = np.mgrid[0:n, 0:n] / n; g = spec(n, -1.7, 2, sx=7, sy=1.0, seed=80) * 0.020; knots = [(0.27, 0.31, 0.050), (0.77, 0.72, 0.038)]; ph = y + g
    for kx, ky, s in knots: dx = (x - kx + 0.5) % 1 - 0.5; dy = (y - ky + 0.5) % 1 - 0.5; ph = ph + 0.05 * np.sign(dy) * np.exp(-((dx / (s * 3.2)) ** 2 + (dy / (s * 1.9)) ** 2))
    ring = 0.5 + 0.5 * np.sin(ph * 2 * np.pi * 14); ring = ring ** 1.6; fib = spec(n, -0.55, 25, sx=26, sy=1.0, seed=81); por = step(1.35, 2.3, spec(n, -0.2, 60, sx=16, sy=1.0, seed=82)); kn = np.zeros((n, n))
    for kx, ky, s in knots: dx = (x - kx + 0.5) % 1 - 0.5; dy = (y - ky + 0.5) % 1 - 0.5; q = np.hypot(dx / (s * 1.25), dy / (s * 0.85)); kn = np.maximum(kn, step(1.1, 0.5, q) * (0.75 + 0.25 * np.sin(q * 20)))
    v = np.clip(0.62 - 0.30 * ring + 0.10 * fib - 0.25 * por - 0.42 * kn, 0.05, 1); c = mix(np.broadcast_to(rgb('#5a4632'), (n, n, 3)), rgb('#c9b391'), v); h = -ring * 1.6 + fib * 0.8 - por * 2.4 - kn * 1.2; save('wood', c, h, 0.60 + 0.14 * ring + 0.12 * por, 0.55, 5, norm=True)
def bark():
    n = 1024; wx = spec(n, -1.9, 2, seed=90) * 16; a, b, i = cells(n, 6, 91, 0.95, sx=3, sy=1); d = warp(b - a, wx, wx * 0.5 + spec(n, -1.6, 4, seed=92) * 10); plate = step(0.02, 0.42, d); a2, b2, i2 = cells(n, 14, 93, 1.0, sx=2, sy=1); d2 = step(0, 0.25, warp(b2 - a2, wx * 0.6, wx * 0.4)); f = spec(n, -0.9, 14, sx=1.0, sy=4.0, seed=94); h = plate * 14 + d2 * 3.2 + f * 1.5; c = mix(np.broadcast_to(rgb('#2c2119'), (n, n, 3)), rgb('#8a7662'), np.clip(plate * 0.72 + f * 0.09 + d2 * 0.12 - 0.05, 0, 1)); li = step(0.70, 0.92, unit(spec(n, -1.4, 4, seed=95))) * plate; c = mix(c, rgb('#8b9372'), li * 0.35); save('bark', c.transpose(1, 0, 2), blur(h, 1.0).T, 0.88, 0.55, 8, norm=True)
def stone():
    n = 1024; b = spec(n, -1.6, 2, seed=100); f = spec(n, -0.35, 40, seed=101); pit = step(1.5, 2.6, spec(n, -0.7, 20, 200, seed=102)); a, _, w = cells(n, 120, 103, 1.0); fl = (w > 0.6) * np.clip(1 - a / 0.45, 0, 1); h = b * 1.8 + f * 0.7 - pit * 4; c = mix(np.broadcast_to(rgb('#8d867e'), (n, n, 3)), rgb('#c9c3ba'), unit(b * 0.8 + f * 0.5)); c = mix(c, rgb('#5f5a55'), fl * 0.35 * (w > 0.8)); c = mix(c, rgb('#eceae4'), fl * 0.4 * (w < 0.7)); c = c * (1 - 0.35 * pit)[..., None]; save('stone', c, h, 0.78 + 0.1 * pit, 0.6, 6, norm=True)
def plaster():
    n = 1024; b = spec(n, -1.9, 2, seed=110); s = spec(n, -1.0, 9, 120, sx=2, seed=111); g = spec(n, -0.1, 80, seed=112); h = b * 2.2 + s * 1.0 + g * 0.3; c = mix(np.broadcast_to(rgb('#c9c2b6'), (n, n, 3)), rgb('#efe9de'), unit(b * 0.7 + s * 0.5)); save('plaster', c, h, 0.82, 0.55, 8, norm=False)
def paint():
    n = 1024; b = spec(n, -1.6, 3, seed=120); s = spec(n, -0.7, 14, 170, sx=9, seed=121); w = step(1.9, 2.8, spec(n, -1.3, 6, 120, seed=122)); h = s * 0.62 + b * 0.5 - w * 1.5; c = mix(np.broadcast_to(rgb('#cfcac2'), (n, n, 3)), rgb('#f2efe9'), unit(s * 0.45 + b * 0.7)); c = c * (1 - 0.18 * w)[..., None]; save('paint', c, h, 0.42 + 0.10 * unit(b) + 0.3 * w, 0.5, 6, norm=False)
def cloth():
    n = 1024; y, x = np.mgrid[0:n, 0:n] / n; k = 64; jit = spec(n, -1.4, 6, seed=130) * 0.10; u = (x * k + jit); v = (y * k + jit); ov = ((np.floor(u) + np.floor(v)) % 2) == 0; wu = np.abs(np.sin(np.pi * u)); wv = np.abs(np.sin(np.pi * v)); hh = np.where(ov, wv ** 0.7 * (0.65 + 0.35 * wu), wu ** 0.7 * (0.65 + 0.35 * wv)); f = spec(n, -0.3, 80, seed=131); h = hh * 5 + f * 0.5; c = mix(np.broadcast_to(rgb('#a59e94'), (n, n, 3)), rgb('#f1ede6'), np.clip(hh * 0.8 + f * 0.05 + spec(n, -1.6, 3, seed=132) * 0.05, 0, 1)); save('cloth', c, h, 0.92, 0.5, 4, norm=False)
def metal():
    n = 1024; s = spec(n, -0.5, 20, sx=30, seed=140); b = spec(n, -1.7, 2, seed=141); d = step(2.0, 3.0, spec(n, -1.0, 12, seed=142)); h = s * 0.4 + b * 0.3 - d * 1.2; c = mix(np.broadcast_to(rgb('#b9b6b0'), (n, n, 3)), rgb('#efece6'), unit(b * 0.6 + s * 0.3)); save('metal', c, h, np.clip(0.30 + 0.12 * unit(b) + 0.08 * unit(s) + 0.25 * d, 0, 1), 0.4, 6, norm=False)
def clay():
    n = 1024; b = spec(n, -1.7, 2, seed=150); f = spec(n, -0.4, 40, seed=151); r = spec(n, -1.2, 5, sx=14, seed=152); sp = step(2.0, 3.0, spec(n, -0.3, 60, seed=153)); h = b * 1.2 + f * 0.5 + r * 0.9 - sp * 2; c = mix(np.broadcast_to(rgb('#a99a8e'), (n, n, 3)), rgb('#e4d9cd'), unit(b * 0.7 + f * 0.35 + r * 0.3)); c = c * (1 - 0.2 * sp)[..., None]; save('clay', c, h, 0.84, 0.6, 6, norm=False)
def straw():
    n = 1024; H, T, I = strokes(n, 5200, 210, 7, 160, stiff=0.9); H = np.maximum(H, 0); c = mix(np.broadcast_to(rgb('#8f7740'), (n, n, 3)), rgb('#e3cd8a'), np.clip(I * 0.8 + 0.1, 0, 1)); c = c * (0.5 + 0.55 * unit(H))[..., None]; save('straw', c, blur(H, 0.8) * 8, 0.7, 0.55, 6, norm=True)
ALL = [grass, litter, dirt, sand, rock, redrock, snow, wood, bark, stone, plaster, paint, cloth, metal, clay, straw]
if __name__ == '__main__': [f() for f in ALL if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]]
