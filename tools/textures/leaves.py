#!/usr/bin/env python3
"""Draws game/tex/leaves.webp: the sprigs that trees, bushes, pines, palms and ferns are put together from. Every leaf is drawn here
by rule (outline, midrib, veins, light from above), nothing is photographed or copied.
  python3 tools/textures/leaves.py     needs numpy and Pillow
The picture is 4 x 2 fields of 512 dots: sprig, blossom, pine twig, bush / palm frond (two fields wide), fern, long leaves.
The colours are kept near grey-green so that the tint of each tree decides; their mean brightness is 1/3 in linear light."""
import os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'game', 'tex'); F = 512; Z = 3; S = F * Z

def leaf(d, x, y, a, L, w, col, kind='oval', vein=True):
    """one leaf from its stem at x, y, pointing along a"""
    ca, sa = math.cos(a), math.sin(a); P = lambda t, s: (x + (t * ca - s * sa) * L, y + (t * sa + s * ca) * L)
    n = 16; prof = {'oval': lambda t: math.sin(math.pi * t ** 0.8) ** 0.9 * (1 - 0.15 * t), 'round': lambda t: math.sqrt(max(0, 1 - (2 * t - 1) ** 2)), 'long': lambda t: math.sin(math.pi * t ** 0.6) ** 0.8, 'petal': lambda t: math.sin(math.pi * min(1, t ** 1.5 * 0.86 + 0.02)) ** 0.7}[kind]
    up = [P(i / n, prof(i / n) * w) for i in range(n + 1)]; dn = [P(i / n, -prof(i / n) * w) for i in range(n + 1)]; q = lambda k: tuple(int(max(0, min(255, c * k))) for c in col) + (255,)
    # the half that looks up is lighter
    lit = (-sa * 0.4 + ca * 0.9); A, B = (1.09, 0.88) if lit > 0 else (0.88, 1.09)
    d.polygon(up + [P(1, 0), P(0, 0)], fill=q(B)); d.polygon(dn + [P(1, 0), P(0, 0)], fill=q(A))
    if vein:
        for i in range(2, n - 2, 2):
            t = i / n
            for s in (1, -1): d.line([P(t, 0), P(min(1, t + 0.12), s * prof(min(1, t + 0.12)) * w * 0.82)], fill=q(0.86), width=max(1, int(L * 0.012)))
        d.line([P(0, 0), P(0.97, 0)], fill=q(1.22), width=max(1, int(L * 0.022)))
def field(): im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)
def stick(d, pts, w0, w1, c):
    for i in range(len(pts) - 1): w = w0 + (w1 - w0) * i / max(1, len(pts) - 2); d.line([pts[i], pts[i + 1]], fill=c, width=max(1, int(w))); r = w / 2; d.ellipse([pts[i + 1][0] - r, pts[i + 1][1] - r, pts[i + 1][0] + r, pts[i + 1][1] + r], fill=c)
def sprig(seed, n, L, w, kind, base, spread=0.40, layers=4, vein=True, hue=7, twig=(96, 78, 58, 255), dim=0.46, wild=0.75):
    random.seed(seed); im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    for k in range(layers):
        lay, d = field(); f = k / max(1, layers - 1); light = dim + (1 - dim) * f; m = int(n / layers)
        for i in range(m):
            a = 2 * math.pi * (i + random.random() * 0.8) / m + k * 0.7; r = S * spread * (1 - f * 0.42) * math.sqrt((i % 3 + random.random()) / 3) * 0.86; x, y = S / 2 + math.cos(a) * r, S / 2 + math.sin(a) * r
            if k == 0: stick(d, [(S / 2, S / 2), (x, y)], 9, 4, twig)
            c = tuple(b * light * (0.90 + 0.2 * random.random()) + random.uniform(-hue, hue) * light for b in base); leaf(d, x, y, a + random.uniform(-wild, wild), S * L * random.uniform(0.75, 1.15), w, c, kind, vein)
        if k: # a soft shade under each layer
            al = lay.split()[3]; sh = al.filter(ImageFilter.GaussianBlur(S * 0.010)).transform((S, S), Image.AFFINE, (1, 0, 0, 0, 1, -S * 0.012)); dark = Image.new('RGBA', (S, S), (0, 0, 0, 0)); dark.putalpha(Image.composite(sh.point(lambda v: int(v * 0.42)), Image.new('L', (S, S), 0), im.split()[3])); im = Image.alpha_composite(im, dark)
        im = Image.alpha_composite(im, lay)
    return im
def pine(seed):
    random.seed(seed); im, d = field(); x0 = S * 0.04; 
    for back in (0.55, 0.8, 1.0):
        for t in np.linspace(0.02, 0.94, 11):
            for s in (1, -1):
                bx = x0 + S * 0.90 * t; by = S / 2 + S * 0.02 * math.sin(t * 5); L = S * 0.40 * (1 - t) ** 0.75 + S * 0.06; a = s * (0.95 - 0.35 * t) + random.uniform(-0.1, 0.1); ex, ey = bx + math.cos(a) * L, by + math.sin(a) * L; stick(d, [(bx, by), (ex, ey)], 7, 3, (92, 74, 56, 255)); m = int(L / 9)
                for i in range(m):
                    q = i / m; px, py = bx + (ex - bx) * q, by + (ey - by) * q; l = back * random.uniform(0.85, 1.1)
                    for g in (1, -1): b = a + g * random.uniform(0.45, 0.85); n = S * random.uniform(0.035, 0.055); d.line([(px, py), (px + math.cos(b) * n, py + math.sin(b) * n)], fill=(int(120 * l), int(150 * l), int(118 * l), 255), width=int(4 + 2 * random.random()))
                b = a; d.line([(ex, ey), (ex + math.cos(b) * S * 0.04, ey + math.sin(b) * S * 0.04)], fill=(int(150 * back), int(182 * back), int(135 * back), 255), width=5)
    stick(d, [(0, S / 2), (S * 0.55, S / 2 + 6), (S * 0.96, S / 2)], 15, 5, (104, 82, 60, 255)); return im
def frond(seed, wide, pairs, L, w, base, droop=0.35):
    """a stem with leaflets on both sides. It lies along x"""
    random.seed(seed); W = S * wide; im = Image.new('RGBA', (W, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); y = S / 2
    for back in (0.62, 1.0):
        for i in range(pairs):
            t = (i + 0.5) / pairs; x = W * (0.05 + 0.90 * t); l = S * L * math.sin(math.pi * min(1, 0.16 + t * 0.84)) ** 0.7
            for s in (1, -1): a = s * (1.12 - 0.55 * t) + random.uniform(-0.09, 0.09); c = tuple(b * back * random.uniform(0.86, 1.1) for b in base); leaf(d, x, y, a, l * (0.92 + 0.12 * random.random()), w, c, 'long')
    stick(d, [(0, y), (W * 0.5, y), (W * 0.97, y)], 20, 6, tuple(int(b * 1.12) for b in base) + (255,)); return im
def done(im, wide=1):
    im = im.resize((F * wide, F), Image.LANCZOS); a = np.asarray(im).astype(float) / 255; al = a[..., 3]; c = a[..., :3]
    lin = c ** 2; m = (lin * al[..., None]).sum((0, 1)) / al.sum(); g = m.mean(); c = np.clip(c * math.sqrt(1 / 3 / g), 0, 1)
    return np.dstack([c, al])
if __name__ == '__main__':
    G = (128, 150, 108); A = np.zeros((F * 2, F * 4, 4))
    put = lambda x, y, a: A.__setitem__((slice(y * F, y * F + F), slice(x * F, x * F + a.shape[1])), a)
    put(0, 0, done(sprig(3, 170, 0.135, 0.30, 'oval', G, layers=5, wild=1.7))); put(1, 0, done(sprig(5, 230, 0.082, 0.52, 'petal', (170, 150, 158), vein=False, hue=8, dim=0.62, wild=2.2))); put(2, 0, done(pine(4))); put(3, 0, done(sprig(9, 210, 0.095, 0.42, 'round', G, layers=5, wild=1.8)))
    put(0, 1, done(frond(6, 2, 44, 0.46, 0.055, (134, 152, 108)), 2)); put(2, 1, done(frond(8, 1, 24, 0.40, 0.13, (124, 152, 104)))); put(3, 1, done(sprig(12, 60, 0.30, 0.13, 'long', G, spread=0.24)))
    im = Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')); p = os.path.join(OUT, 'leaves.webp'); im.save(p, quality=80, alpha_quality=80, method=6); print(os.path.getsize(p) // 1024, 'KB')
