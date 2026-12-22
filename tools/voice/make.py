"""Makes the game's voices with VoxCPM2 (Apache-2.0). Runs on the repository's build machines, never in the game.

audition: invents each character in cast.json from its description, a few takes each, and prints them for choosing.
Every take is written out again by a speech recognizer, so a take that says the wrong words is easy to see.
"""
import base64, io, json, os, re, subprocess, sys, time
import numpy as np, soundfile as sf, librosa, torch

HERE = os.path.dirname(os.path.abspath(__file__))
load = lambda name: json.load(open(os.path.join(HERE, name), encoding="utf-8"))
T0 = time.time()
def log(*a): print(f"{time.time() - T0:.0f}s", *a, flush=True)

def words(t):
    return re.sub(r"[^a-z0-9 ]", "", t.lower().replace("-", " ")).split()

def errors(said, want):
    """Word errors between two lists of words."""
    row = list(range(len(want) + 1))
    for i, a in enumerate(said, 1):
        prev, row[0] = row[0], i
        for j, b in enumerate(want, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (a != b))
    return row[-1]

def tune(x, sr):
    """Middle pitch in Hz, and how much the pitch moves around it in semitones (a flat robot voice moves very little)."""
    y = librosa.resample(x, orig_sr=sr, target_sr=16000)
    f, ok, _ = librosa.pyin(y, fmin=60, fmax=900, sr=16000, frame_length=1024, hop_length=320)
    f = f[ok & ~np.isnan(f)]
    if len(f) < 8: return 0, 0
    m = float(np.median(f)); s = 12 * np.log2(f / m)
    return round(m), round(float(np.std(np.clip(s, -14, 14))), 2)

def send(tag, name, data):
    b = base64.b64encode(data).decode()
    for i in range(0, len(b), 30000): print(f"{tag} {name} {i // 30000} {b[i:i + 30000]}", flush=True)

def flac16(x, sr):
    b = io.BytesIO(); sf.write(b, librosa.resample(x, orig_sr=sr, target_sr=16000), 16000, format="FLAC"); return b.getvalue()

def mp3(x, sr, rate="64k"):
    b = io.BytesIO(); sf.write(b, x, sr, format="WAV"); return subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "-", "-ac", "1", "-ar", "24000", "-b:a", rate, "-f", "mp3", "-"], input=b.getvalue(), stdout=subprocess.PIPE, check=True).stdout

class Studio:
    def __init__(self):
        from voxcpm import VoxCPM
        from faster_whisper import WhisperModel
        torch.set_num_threads(os.cpu_count())
        self.m = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False, optimize=False, device="cpu"); self.sr = self.m.tts_model.sample_rate
        self.ear = WhisperModel("small.en", device="cpu", compute_type="int8"); log("ready", self.sr, os.cpu_count(), "cores")
    def say(self, text, seed, ref=None, steps=10, cfg=2.0):
        t = time.time(); torch.manual_seed(seed); x = self.m.generate(text=text, reference_wav_path=ref, cfg_value=cfg, inference_timesteps=steps, retry_badcase=False, max_len=400)
        x = np.asarray(x, dtype=np.float32); return x, (time.time() - t) / max(0.1, len(x) / self.sr)
    def hear(self, x):
        y = librosa.resample(x, orig_sr=self.sr, target_sr=16000); return " ".join(s.text.strip() for s in self.ear.transcribe(y, language="en", beam_size=5)[0])

def audition(who, takes):
    st, c = Studio(), load("cast.json")[who]
    for k in range(takes):
        seed = 100 + k * 37; x, rtf = st.say(f"({c['voice']}){c['sample']}", seed); heard = st.hear(x); want = words(c["sample"])
        hz, move = tune(x, st.sr); print("TAKE", json.dumps({"who": who, "seed": seed, "secs": round(len(x) / st.sr, 1), "slow": round(rtf, 1), "wrong": errors(words(heard), want), "of": len(want), "hz": hz, "move": move, "heard": heard}), flush=True)
        send("REF", f"{who}-{seed}.flac", flac16(x, st.sr)); send("MP3", f"{who}-{seed}.mp3", mp3(x, st.sr))

if __name__ == "__main__":
    job = load("job.json")
    if job["mode"] == "audition": audition(sys.argv[1], job["takes"])
