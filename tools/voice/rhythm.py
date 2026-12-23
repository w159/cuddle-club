"""The rhythm and melody of a clip: its gaps, how the pitch moves, and how the sentences end. make.py uses it to choose between takes.
By hand: python tools/voice/rhythm.py clip.mp3 [more clips]
"""
import json, sys
import librosa, numpy as np, parselmouth

# How people read to children: 44 pieces of eleven public domain LibriVox recordings, as the middle and the usual spread to each side.
PEOPLE = {"pitch_sd": (4.0, 1.3), "phrase_mid_sd": (2.0, 1.2), "pause_mean": (.48, .14), "pause_cv": (.42, .2)}

def phrases(y):
    """Start and end of each stretch of speech, in hundredths of a second. A gap under 0.15 s belongs to a consonant."""
    db = 20 * np.log10(librosa.feature.rms(y=y, frame_length=640, hop_length=160)[0] + 1e-7); loud = np.concatenate([[False], db > np.percentile(db, 95) - 27, [False]])
    edge = np.flatnonzero(loud[1:] != loud[:-1]); out = []
    for a, b in zip(edge[::2], edge[1::2]):
        if b - a < 4: continue
        if out and a - out[-1][1] < 15: out[-1][1] = b
        else: out.append([a, b])
    return out

def pitch(y, sr):
    """Times, and the pitch in semitones around the middle one. The second look stays inside this voice's own range, so a pitch heard an octave off does not count as melody."""
    s = parselmouth.Sound(y.astype(np.float64), sr); p = s.to_pitch_ac(.01, 60, very_accurate=False, pitch_ceiling=450); q = p.selected_array["frequency"]; q = q[q > 0]
    if len(q) > 20: p = s.to_pitch_ac(.01, max(55, .7 * np.percentile(q, 25)), very_accurate=True, pitch_ceiling=2 * np.percentile(q, 75))
    hz = p.selected_array["frequency"]; t = p.xs()[hz > 0]; hz = hz[hz > 0]; mid = float(np.median(hz)) if len(hz) else 1.0; return t, 12 * np.log2(hz / mid), mid

def measure(path):
    y, sr = librosa.load(path, sr=16000, mono=True); ph = phrases(y); t, st, mid = pitch(y, sr); mids, ends = [], []
    for a, b in ph:
        s = st[(t >= a * .01) & (t <= b * .01)]
        if len(s) > 7: mids.append(np.median(s)); ends.append(round(float(np.median(s[-8:]) - np.median(s)), 1))
    gaps = [round((b[0] - a[1]) * .01, 2) for a, b in zip(ph, ph[1:])]; sd = lambda v: float(np.std(v)) if len(v) else 0.0; mean = float(np.mean(gaps)) if gaps else 0.0
    return {"hz": round(mid), "pitch_sd": round(sd(np.clip(st, -12, 12)), 2), "phrase_mid_sd": round(sd(mids), 2), "pause_mean": round(mean, 2), "pause_cv": round(sd(gaps) / mean, 2) if gaps else 0, "gaps": gaps, "ends": ends}

def unlike(r):
    """0 when a clip moves like a person reading to a child, and more the further it is from that. A line with fewer than two gaps has no rhythm to judge, only a melody."""
    short = len(r["gaps"]) < 2; same = not short and max(r["ends"], default=0) < -1  # every sentence falls at its end
    return round(sum(max(0, abs(r[k] - m) / w - 1) for k, (m, w) in PEOPLE.items() if not short or k == "pitch_sd") + same, 2)

if __name__ == "__main__":
    for f in sys.argv[1:]: r = measure(f); print(f, unlike(r), json.dumps(r))
