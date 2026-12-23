"""Says the same two letters in different ways, so the ways can be compared by ear. Runs on the repository's build machines, never in the game.
Every voice here is invented from a written description or is the game's own invented one. None copies a real person.
Each take is printed with its words (written down by a speech recognizer) and its rhythm (rhythm.py), for choosing.
"""
import base64, io, json, os, subprocess, sys, time, urllib.parse, urllib.request
import numpy as np, soundfile as sf, librosa, torch
from rhythm import measure, unlike

HERE = os.path.dirname(os.path.abspath(__file__)); T0 = time.time(); REF = os.path.join(HERE, "refs/daddy.flac")
REF_TEXT = json.load(open(os.path.join(HERE, "cast.json")))["daddy"]["sample"]
LINES = {l["id"]: l for l in json.load(open(os.path.join(HERE, "lines.json"), encoding="utf-8"))}
EVE, DAY = LINES[1580]["text"], LINES[1590]["text"]
torch.set_num_threads(os.cpu_count())
def log(*a): print(f"{time.time() - T0:.0f}s", *a, flush=True)

EAR = None
def heard(x, sr):
    global EAR
    if EAR is None:
        from faster_whisper import WhisperModel
        EAR = WhisperModel("small.en", device="cpu", compute_type="int8")
    return " ".join(s.text.strip() for s in EAR.transcribe(librosa.resample(x, orig_sr=sr, target_sr=16000), language="en", beam_size=5)[0])

def out(name, x, sr, text, t):
    """Prints one take: the notes on it, then the sound."""
    x = np.asarray(x, dtype=np.float32).reshape(-1); x = x / max(1e-4, np.abs(x).max()) * .9; w = f"/tmp/{name}.wav"; sf.write(w, x, sr)
    r, _ = measure(w, text); r.update(name=name, unlike=unlike(r), took=round(time.time() - t), heard=heard(x, sr)); print("TAKE", json.dumps(r), flush=True)
    b = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", w, "-ac", "1", "-ar", "24000", "-b:a", "96k", "-f", "mp3", "-"], stdout=subprocess.PIPE, check=True).stdout; b = base64.b64encode(b).decode()
    for i in range(0, len(b), 30000): print(f"MP3 {name}.mp3 {i // 30000} {b[i:i + 30000]}", flush=True)
    return r

def go(name, text, seed, f):
    t = time.time(); torch.manual_seed(seed); np.random.seed(seed)
    try: x, sr = f(); return out(name, x, sr, text, t), x, sr
    except Exception as e: log("FAILED", name, type(e).__name__, str(e)[:300])

DAD = {
  "talk": "A real American dad in his mid thirties talking to his little kid who is right next to him. Medium low warm voice, relaxed and spontaneous, a smile in the voice. He talks the way people talk at the kitchen table, not like a narrator: quick little phrases, stretches the words that matter, uneven pauses, pitch moving up and down freely.",
  "hush": "A young American father, warm baritone, leaning in close at bedtime and sharing something exciting with his daughter in a low voice. Intimate and playful, a little breath in the voice, slows down on the magical part, then a quick amused aside at the end.",
  "play": "A cheerful American dad, thirty five, natural medium low voice, telling his kid something fun. Lively and affectionate, lots of melody, big smile, chuckling at his own joke, casual conversational speech.",
}

def qwen():
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", device_map="cpu", dtype=torch.float32, attn_implementation="sdpa"); log("ready")
    def say(text, how): w, sr = m.generate_voice_design(text=text, language="English", instruct=how); return w[0], sr
    for k in range(4):
        for n, how in DAD.items(): go(f"qwen-{n}-eve-{k}", EVE, 10 + k, lambda: say(EVE, how))
    for n, how in DAD.items(): go(f"qwen-{n}-day-0", DAY, 10, lambda: say(DAY, how))

HELLO = "Okay, so, guess what I did today? I tried to make pancakes, and one of them came out shaped like a duck. A real duck! I laughed so hard. And you know what? I saved it for you."
DAD["deep"] = "An American dad in his late thirties with a low, slightly husky voice, calm but lively. He is telling his kid a little story on the couch, amused and full of affection. Natural everyday speech with uneven pauses, words stretched for fun, the voice rising in the middle and dropping at the end."
def design(n):
    """Invents a dad from a description, keeps the take that moves most like a person, and says both letters in that voice, several takes each."""
    import gc
    from qwen_tts import Qwen3TTSModel
    get = lambda kind: Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-" + kind, device_map="cpu", dtype=torch.float32, attn_implementation="sdpa")
    m = get("VoiceDesign"); best = None; log("ready")
    def new(): w, sr = m.generate_voice_design(text=HELLO, language="English", instruct=DAD[n]); return w[0], sr
    for k in range(6):
        q = go(f"{n}-hello-{k}", HELLO, 60 + k, new)
        if q and (s := q[0]["unlike"] + max(0, 95 - q[0]["hz"], q[0]["hz"] - 145) / 15) is not None and (best is None or s < best[0]): best = (s, k, q[1], q[2])
    log("chose", n, best[1], best[0]); del m; gc.collect(); m = get("Base"); p = m.create_voice_clone_prompt(ref_audio=(best[2], best[3]), ref_text=HELLO)
    def say(text): w, sr = m.generate_voice_clone(text=text, language="English", voice_clone_prompt=p); return w[0], sr
    for t, text in (("eve", EVE), ("day", DAY)):
        for k in range(4): go(f"{n}-{t}-{k}", text, 70 + k, lambda: say(text))

def vox():
    from voxcpm import VoxCPM
    m = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False, optimize=False, device="cpu"); tm = m.tts_model; tm.to(torch.float32); tm.config.dtype = "float32"
    for lm in (tm.base_lm, tm.residual_lm): lm.setup_cache(1, 1024, tm.device, torch.float32)
    log("ready")
    def say(text, **k): return m.generate(text=text, retry_badcase=False, max_len=420, **k), tm.sample_rate
    for k in range(3):
        for n, how in DAD.items(): go(f"vox-{n}-eve-{k}", EVE, 20 + k, lambda: say(f"({how}){EVE}", cfg_value=2.0, inference_timesteps=20))
        go(f"vox-carryon-eve-{k}", EVE, 20 + k, lambda: say(EVE, prompt_wav_path=REF, prompt_text=REF_TEXT, reference_wav_path=REF, cfg_value=1.6, inference_timesteps=20))
    go("vox-talk-day-0", DAY, 20, lambda: say(f"({DAD['talk']}){DAY}", cfg_value=2.0, inference_timesteps=20))

def chatter():
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cpu"); log("ready")
    for t, text in (("eve", EVE), ("day", DAY)):
        for ex, cfg in ((.5, .5), (.7, .3), (.9, .3), (.6, .2)):
            for k in range(2): go(f"chatter-{ex}-{cfg}-{t}-{k}", text, 30 + k, lambda: (m.generate(text, audio_prompt_path=REF, exaggeration=ex, cfg_weight=cfg).numpy()[0], m.sr))

def vibe():
    from transformers import AutoModelForTextToWaveform, AutoProcessor
    i = "vibevoice/VibeVoice-1.5B-hf"; p = AutoProcessor.from_pretrained(i); m = AutoModelForTextToWaveform.from_pretrained(i, dtype=torch.float32); log("ready"); ref = librosa.load(REF, sr=24000)[0]; sf.write("/tmp/ref.wav", ref, 24000)
    def say(text, **k):
        q = p.apply_chat_template([{"role": "0", "content": [{"type": "text", "text": text}, {"type": "audio", "path": "/tmp/ref.wav"}]}], return_dict=True, tokenize=True, add_generation_prompt=True).to(m.device, m.dtype); a = m.generate(**q, max_new_tokens=260, **k); a = a[0] if isinstance(a, (list, tuple)) else a; return a.float().cpu().numpy().reshape(-1), 24000
    for t, text in (("eve", EVE), ("day", DAY)):
        for k in range(3): go(f"vibe-1.3-{t}-{k}", text, 40 + k, lambda: say(text, guidance_scale=1.3, num_diffusion_steps=10))
        go(f"vibe-2-{t}-0", text, 40, lambda: say(text, guidance_scale=2.0, num_diffusion_steps=20))

def people():
    """How people sound when they read to children: LibriVox recordings, which are in the public domain. Only measured, never copied."""
    get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
    for title in ("velveteen rabbit", "peter rabbit", "night before christmas", "winnie-the-pooh", "raggedy ann", "wizard of oz"):
        try:
            for d in json.loads(get("https://archive.org/advancedsearch.php?" + urllib.parse.urlencode({"q": f'collection:librivoxaudio AND title:("{title}")', "fl[]": "identifier", "rows": 2, "output": "json"})))["response"]["docs"]:
                i = d["identifier"]; f = [x["name"] for x in json.loads(get(f"https://archive.org/metadata/{i}/files"))["result"] if x["name"].endswith("_64kb.mp3")]
                if not f: continue
                open("/tmp/p.mp3", "wb").write(get(f"https://archive.org/download/{i}/{urllib.parse.quote(f[min(1, len(f) - 1)])}"))
                for k, at in enumerate((60, 90, 120, 150)):
                    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", str(at), "-t", "14", "-i", "/tmp/p.mp3", "-ac", "1", "-ar", "16000", "/tmp/p.wav"], check=True); r, _ = measure("/tmp/p.wav"); r["name"] = f"{i} {at}s"; print("PERSON", json.dumps(r), flush=True)
        except Exception as e: log("FAILED", title, type(e).__name__, str(e)[:200])

if __name__ == "__main__":
    if sys.argv[1] == "chatter": people()
    design(sys.argv[1]) if sys.argv[1] in DAD else globals()[sys.argv[1]](); log("done")
