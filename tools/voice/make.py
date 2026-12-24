"""Makes the game's voices with VoxCPM2, and Daddy's with Qwen3-TTS (both Apache-2.0). Runs on the repository's build machines, never in the game.
Every voice is invented from a written description. None is a copy of a real person or of a known character.

audition: invents each character in cast.json from its description, a few takes each, and prints them for choosing.
moods: says a sample in the chosen voice once for each feeling, in several takes, for choosing refs/<who>-<mood>.flac. A line copies the
melody of its reference, so a reference in the right mood is what makes a cheer sound like a cheer.
check: listens to the finished clips in game/voice and compares them with the script.
record: says every line of lines.json in its character's chosen voice (refs/) with its mood, and prints the clips for pack.py.
Every take is written out again by a speech recognizer, so a take that says the wrong words is easy to see.
"""
import base64, difflib, gc, io, json, os, re, subprocess, sys, time
import inflect, librosa, numpy as np, soundfile as sf, torch
from rhythm import measure, unlike

HERE = os.path.dirname(os.path.abspath(__file__))
load = lambda name: json.load(open(os.path.join(HERE, name), encoding="utf-8"))
NUM = inflect.engine(); MOODS = load("moods.json"); T0 = time.time()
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
    b = io.BytesIO(); sf.write(b, x, sr, format="WAV"); return subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "-", "-ac", "1", "-ar", "24000", "-b:a", rate, "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "-"], input=b.getvalue(), stdout=subprocess.PIPE, check=True).stdout

class Hearing:
    """Writes down what is said in a clip."""
    def __init__(self):
        from faster_whisper import WhisperModel
        self.ear = WhisperModel("small.en", device="cpu", compute_type="int8")
    def hear(self, x):
        y = librosa.resample(x, orig_sr=self.sr, target_sr=16000); return " ".join(s.text.strip() for s in self.ear.transcribe(y, language="en", beam_size=5)[0])

class Studio(Hearing):
    def __init__(self):
        from voxcpm import VoxCPM
        super().__init__()
        torch.set_num_threads(os.cpu_count())
        self.m = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False, optimize=False, device="cpu"); tm = self.m.tts_model; self.sr = tm.sample_rate
        # Two things make it slow on a build machine: half precision without the chip's help for it, and a memory of 8192 steps that is read whole at every step. A line needs a few hundred.
        cpu = open("/proc/cpuinfo").read(); quick = "avx512_bf16" in cpu or "amx_bf16" in cpu; kind = torch.bfloat16 if quick else torch.float32
        if not quick: tm.to(kind); tm.config.dtype = "float32"
        for lm in (tm.base_lm, tm.residual_lm): lm.setup_cache(1, 768, tm.device, kind)
        log(re.search(r"model name\s*: (.*)", cpu)[1], kind)
        log("ready", self.sr, os.cpu_count(), "cores")
    def say(self, text, seed, ref=None, steps=10, cfg=2.0, limit=0):
        t = time.time(); torch.manual_seed(seed); x = self.m.generate(text=text, reference_wav_path=ref, cfg_value=cfg, inference_timesteps=steps, retry_badcase=False, max_len=int(16 + limit * .9) if limit else 400)  # 6.25 steps make one second of sound
        x = np.asarray(x, dtype=np.float32); return x, (time.time() - t) / max(0.1, len(x) / self.sr)

class Talker(Hearing):
    """Qwen3-TTS. It carries the rhythm of natural talk better than VoxCPM2, which paused as long at every full stop. It copies the invented voice of refs/<who>.flac, whose words are the sample in cast.json."""
    def __init__(self, who, kind="Base"):
        from qwen_tts import Qwen3TTSModel
        super().__init__(); torch.set_num_threads(os.cpu_count()); c = load("cast.json")[who]; self.how, self.sr = c["voice"], 24000
        self.m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-" + kind, device_map="cpu", dtype=torch.float32, attn_implementation="sdpa")
        if kind == "Base": self.me = self.m.create_voice_clone_prompt(ref_audio=os.path.join(HERE, "refs", who + ".flac"), ref_text=c["sample"])
        log("ready", kind, os.cpu_count(), "cores")
    def say(self, text, seed, **_):
        parts = text.split("... ")  # it runs straight past three dots, so what stands between them is said by itself, with a breath in between
        if len(parts) > 1: said = [self.say(p, seed + i) for i, p in enumerate(parts)]; gap = np.zeros(int(.5 * self.sr), np.float32); return np.concatenate([y for x, _ in said for y in (trim(x, self.sr), gap)][:-1]), sum(r for _, r in said) / len(said)
        t = time.time(); torch.manual_seed(seed); k = {"text": text, "language": "English", "max_new_tokens": 60 + 2 * len(text)}  # 12.5 steps make one second of sound
        w, sr = self.m.generate_voice_clone(voice_clone_prompt=self.me, **k) if hasattr(self, "me") else self.m.generate_voice_design(instruct=self.how, **k)
        x = np.asarray(w[0], dtype=np.float32); assert sr == self.sr, sr; return x, (time.time() - t) / max(0.1, len(x) / sr)

def talks(who): return load("cast.json")[who].get("program") == "qwen"

def human(x, sr):
    """How far a take is from the way people read to children (rhythm.py): the gaps, the melody, and whether every sentence falls the same way."""
    sf.write("/tmp/take.wav", x, sr); r = measure("/tmp/take.wav"); return unlike(r), r

def audition(who, takes):
    c = load("cast.json")[who]; st = Talker(who, "VoiceDesign") if talks(who) else Studio()
    for k in range(takes):
        seed = 100 + k * 37; x, rtf = st.say(c["sample"] if talks(who) else f"({c['voice']}){c['sample']}", seed); heard = st.hear(x); want = words(c["sample"])
        hz, move = tune(x, st.sr); print("TAKE", json.dumps({"who": who, "seed": seed, "secs": round(len(x) / st.sr, 1), "slow": round(rtf, 1), "wrong": errors(words(heard), want), "of": len(want), "hz": hz, "move": move, "unlike": human(x, st.sr)[0], "heard": heard}), flush=True)
        send("REF", f"{who}-{seed}.flac", flac16(x, st.sr)); send("MP3", f"{who}-{seed}.mp3", mp3(x, st.sr))

# ---------- recording ----------
def spoken(l):
    """The words to say: numbers as words, no shouting capitals (the mood does that)."""
    t = l.get("say") or l["text"]; t = re.sub(r"\d+", lambda m: NUM.number_to_words(int(m[0])).replace("-", " "), t)
    return re.sub(r"\b[A-Z]{2,}\b", lambda m: m[0].capitalize(), t).replace('"', "").replace("...", "...")

def trim(x, sr):
    """Cuts the silence at both ends, with soft edges."""
    _, (a, b) = librosa.effects.trim(x, top_db=36, frame_length=1024, hop_length=256); a, b = max(0, a - int(.02 * sr)), min(len(x), b + int(.12 * sr))
    y = x[a:b].copy(); n, m = int(.008 * sr), int(.06 * sr); y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m); return y

def level(x, sr, loud=1):
    """An even loudness, measured on the voiced parts only, a little under it for a hush and over it for a cheer. Peaks are rounded off."""
    f = librosa.feature.rms(y=x, frame_length=1024, hop_length=256)[0]; voiced = f[f > f.max() * .15]; x = x * (.11 * loud / max(1e-4, float(np.sqrt(np.mean(voiced ** 2)))))
    return np.where(np.abs(x) < .7, x, np.sign(x) * (.7 + .28 * np.tanh((np.abs(x) - .7) / .28))).astype(np.float32)

def split(x, sr, n):
    """Cuts a take of n separate words at its n - 1 longest silences; None when they do not stand apart."""
    p = librosa.effects.split(x, top_db=34, frame_length=1024, hop_length=256)
    if len(p) < n: return None
    gaps = sorted(range(1, len(p)), key=lambda i: p[i][0] - p[i - 1][1], reverse=True)[:n - 1]
    if gaps and min(p[i][0] - p[i - 1][1] for i in gaps) < .13 * sr: return None
    at = [0] + [(p[i][0] + p[i - 1][1]) // 2 for i in sorted(gaps)] + [len(x)]; return [x[a:b] for a, b in zip(at, at[1:])]

SAME = {"2": "two", "too": "two", "to": "two", "4": "four", "for": "four", "hi": "high", "ok": "okay", "colour": "color", "hee": "he", "hehe": "he", "arr": "ar", "your": "youre", "whoa": "woah", "grey": "gray"}
def plain(t): return [SAME.get(w, w) for w in words(re.sub(r"\d+", lambda m: NUM.number_to_words(int(m[0])).replace("-", " "), t))]
def off(heard, want):
    """How far the heard words are from the script: 0 is exact, and the letters are compared too, so a name spelled another way is not a mistake."""
    a, b = plain(heard), plain(want); e = errors(a, b); near = 1 - difflib.SequenceMatcher(None, "".join(a), "".join(b), autojunk=False).ratio(); return e, round(near, 3)

class Ear:
    """Tells the characters apart: which reference voice is a clip closest to (Resemblyzer, Apache-2.0)."""
    def __init__(self):
        from resemblyzer import VoiceEncoder, preprocess_wav
        self.pre, self.net = preprocess_wav, VoiceEncoder("cpu", verbose=False); d = os.path.join(HERE, "refs"); self.refs = {f[:-5]: self.net.embed_utterance(self.pre(os.path.join(d, f))) for f in sorted(os.listdir(d)) if "-" not in f}
    def who(self, x, sr, me):
        w = self.pre(x, source_sr=sr)
        if len(w) < 4800: return None, 0, 0
        v = self.net.embed_utterance(w); s = {k: float(np.dot(v, r)) for k, r in self.refs.items()}; best = max(s, key=s.get); return best, round(s[me], 2), round(s[me] - max(q for k, q in s.items() if k != me), 2)

def ref_for(who, mood):
    f = os.path.join(HERE, "refs", f"{who}-{MOODS[mood]['id']}.flac"); return f if os.path.exists(f) else os.path.join(HERE, "refs", who + ".flac")

LIFT = {"excited": 1, "cheer": 1, "giggle": 1, "curious": .6, "bright": .5, "bigger": 1, "soft": -1, "whisper": -1, "love": -1, "wonder": -.7, "secret": -1}
def moods(what, job):
    """Says the sample in a few takes, keeps the one with the most feeling, and says it again from that one, for a few rounds: each round goes a little further, as long as it is still the same person."""
    st, ear = Studio(), Ear(); who, kind = what.split("/"); m = next(v for v in MOODS.values() if v["id"] == kind); mood = next(k for k, v in MOODS.items() if v is m); ref, up = ref_for(who, mood), LIFT.get(kind, 0)
    for r in range(job["rounds"]):
        best = None
        for k in range(job["takes"]):
            seed = 11 + 97 * k + 1000 * r; x, rtf = st.say(f"({m['how']}){m['sample']}", seed, ref, cfg=job["cfg"], limit=len(m["sample"]) + 40); x = trim(x, st.sr); heard = st.hear(x); e, near = off(heard, m["sample"]); hz, move = tune(x, st.sr); near_who, like, lead = ear.who(x, st.sr, who); n = f"{who}-{kind}-{r}-{k}"; loud = float(np.sqrt(np.mean(x ** 2))); secs = len(x) / st.sr
            score = up * (hz / 60 + 2 * np.log(loud) - secs / 6) + move / 3 * (up >= 0) - 30 * max(0, .8 - like) - 40 * max(0, near - .02)
            print("TAKE", json.dumps({"who": who, "mood": kind, "round": r, "take": k, "secs": round(secs, 1), "slow": round(rtf, 1), "near": near, "hz": hz, "move": move, "like": like, "sounds": near_who, "loud": round(loud, 3), "score": round(float(score), 2), "heard": heard}), flush=True); data = flac16(x, st.sr); send("REF", n + ".flac", data)
            if best is None or score > best[0]: best = (score, data)
        ref = f"/tmp/{who}-{r}.flac"; open(ref, "wb").write(best[1])

def near_hz(who, mood):
    """The usual pitch of a voice, from its reference."""
    return measure(ref_for(who, mood))["hz"]

def share(lines, n):
    """Splits the work into n equal shares. Single words are said in rows of four, because a voice alone on one word is unsteady."""
    rows, by = [], {}
    for l in lines:
        t = spoken(l)
        if len(t.split()) == 1 and l["who"] == "narrator": by.setdefault((l["who"], l["mood"], l.get("key", "")[:6] if l.get("key", "").startswith("letter") else l.get("pack")), []).append(l)
        else: rows.append([l])
    for g in by.values(): rows += [g[i:i + 4] for i in range(0, len(g), 4)]
    cost = lambda r: 25 + sum(len(spoken(l)) for l in r); out = [[0, []] for _ in range(n)]
    for r in sorted(rows, key=cost, reverse=True): s = min(out, key=lambda o: o[0]); s[0] += cost(r); s[1].append(r)
    return [s[1] for s in out]

def record(part, job):
    lines = load("lines.json"); lines = [l for l in lines if not job.get("only") or l["id"] in job["only"]] + job.get("extra", []); mine = share(lines, len(job["who"]))[part] if not job.get("race") else share(lines, 1)[0]; job["seed"] = job.get("seed", 1) + (50000 * part if job.get("race") else 0)  # race: every machine says all of them, the first good one is taken
    log(sum(map(len, mine)), "lines in this share")
    ear, st, program = Ear(), None, None; tries = job.get("tries", 4)
    for row in sorted(mine, key=lambda r: talks(r[0]["who"]) and r[0]["who"]):
        who, mood = row[0]["who"], row[0]["mood"]; talk = talks(who); judge = talk or load("cast.json")[who].get("rhythm") or job.get("rhythm"); own = near_hz(who, mood) if judge else 0
        if (talk and who) != program or st is None: st = None; gc.collect(); program = talk and who; st = Talker(who) if talk else Studio()
        texts = [spoken(l) for l in row]; text = " ... ".join(texts); best = None
        for k in range(tries):
            seed = job.get("seed", 1) + 1000 * k + row[0]["id"]; x, rtf = st.say(text if talk else f"({MOODS[mood]['how']}){text}", seed, ref=ref_for(who, mood), cfg=job.get("cfg", 2.0), limit=len(text) + 9 * (len(row) - 1)); x = trim(x, st.sr); secs = len(x) / st.sr
            heard = st.hear(x); e, near = min((off(heard, text), off(heard, " ".join(l["text"] for l in row))), key=lambda q: q[1]); n = len(re.sub(r"[^a-z]", "", text.lower())); pace = secs / max(1, n + 3)  # seconds a letter
            bad = (0 if not e or near < .004 else .2 if near < .1 else near * 10) + (0 if .035 < pace < .22 + .4 * (len(row) > 1) else 3); cuts = [x] if len(row) == 1 else split(x, st.sr, len(row))
            if not cuts: bad += 5
            if (np.abs(x) > .985).sum() > .002 * st.sr: bad += .6  # shouted so loud that it crackles
            near_who, like, lead = ear.who(x, st.sr, who)
            if like < .7: bad += .5 * (n > 8)  # drifted away from this character
            if near_who not in (None, who) and n > 25: bad += .5
            moves = {}
            if judge: # every take is judged: first the words, then the rhythm, then whether it is the same person in the usual pitch
                stray, moves = human(x, st.sr); bad = 5 * bad + stray + 5 * max(0, .86 - like) * (n > 8) + max(0, abs(moves["hz"] / own - 1) - .1) * 8
            if best is None or bad < best[0]: best = (bad, x, cuts, heard, e, near, k, rtf, near_who, like, lead, moves)
            if bad == 0 and k >= 2 or not judge and (bad == 0 or bad <= .2 and k >= 2): break  # a name or a pun may never be written down as we spell it
        bad, x, cuts, heard, e, near, k, rtf, near_who, like, lead, moves = best; hz, move = tune(x, st.sr)
        print("LINE", json.dumps({"ids": [l["id"] for l in row], "who": who, "mood": mood, "text": text, "heard": heard, "wrong": e, "near": near, "bad": round(bad, 2), "takes": k + 1, "secs": round(len(x) / st.sr, 2), "hz": hz, "move": move, "slow": round(rtf, 1), "cut": bool(cuts), "sounds": near_who, "like": like, "lead": lead, "gaps": moves.get("gaps"), "ends": moves.get("ends")}), flush=True)
        for l, c in zip(row, cuts or []): send("OUT", f"{l['id']}.mp3", mp3(level(trim(c, st.sr), st.sr, MOODS[mood]["loud"]), st.sr, "64k" if talk else "48k"))
    log("done")

def check(part, of):
    """Listens to the clips the game ships, straight out of game/voice, and compares each with the words on the screen."""
    h, ear, lines, d = Hearing(), Ear(), load("lines.json"), os.path.join(HERE, "../../game/voice"); h.sr = 24000; index = json.load(open(os.path.join(d, "index.json")))
    key = lambda l: l["who"] + ":" + re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", (l.get("key") or l["text"]).lower())).strip()
    for l in lines[part::of]:
        at, n = index[l.get("pack") or l["who"]][key(l)]; f = open(os.path.join(d, (l.get("pack") or l["who"]) + ".bin"), "rb"); f.seek(at)
        raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "mp3", "-i", "-", "-f", "f32le", "-ac", "1", "-ar", "24000", "-"], input=f.read(n), stdout=subprocess.PIPE, check=True).stdout; x = np.frombuffer(raw, dtype=np.float32)
        heard = h.hear(np.concatenate([np.zeros(6000, np.float32), x, np.zeros(6000, np.float32)])); e, near = min((off(heard, spoken(l)), off(heard, l["text"])), key=lambda q: q[1]); who, like, lead = ear.who(x, 24000, l["who"])
        print("CHECK", json.dumps({"id": l["id"], "who": l["who"], "text": l["text"], "heard": heard, "wrong": e, "near": near, "secs": round(len(x) / 24000, 2), "sounds": who, "like": like}), flush=True)
    log("done")

if __name__ == "__main__":
    job = load("job.json")
    if job["mode"] == "audition": audition(sys.argv[1], job["takes"])
    elif job["mode"] == "check": check(int(sys.argv[1]), len(job["who"]))
    elif job["mode"] == "moods": moods(sys.argv[1], job)
    else: record(job["who"].index(json.loads(sys.argv[1]) if sys.argv[1].isdigit() else sys.argv[1]), job)
