"""Puts recorded clips into the game. Usage: python3 tools/voice/pack.py <run id of the voices workflow> [more run ids]
Needs the gh command. Clips already in game/voice are kept unless a run has a new one; clips whose line is gone are dropped.
"""
import base64, collections, concurrent.futures, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "../../game/voice"); REPO = "w159/cuddle-club"
api = lambda path: subprocess.run(["gh", "api", f"repos/{REPO}/actions/{path}"], capture_output=True).stdout.decode("utf8", "replace")  # a job stopped before it began has no log

def line_key(l):  # the same as lineKey in game/voice.js
    t = re.sub(r"<[^>]*>", "", l.get("key") or l["text"]).lower().replace("&amp;", "and"); return l["who"] + ":" + re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", t)).strip()

def read(run):
    """The clips and the notes on them from every finished job of a run."""
    jobs = [j["id"] for j in json.loads(api(f"runs/{run}/jobs?per_page=100"))["jobs"] if j["name"].startswith("make") and j["status"] == "completed"]; clips, notes = {}, []
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        for log in ex.map(lambda i: api(f"jobs/{i}/logs"), jobs):
            parts = collections.defaultdict(dict)
            for l in log.splitlines():
                l = re.sub(r"^\S+Z ", "", l); m = re.match(r"OUT (\d+)\.mp3 (\d+) (\S+)$", l)
                if m: parts[int(m[1])][int(m[2])] = m[3]
                elif l.startswith("LINE {"): notes.append(json.loads(l[5:]))
            for i, p in parts.items(): clips[i] = base64.b64decode("".join(p[k] for k in sorted(p)))
    return clips, notes

def main(runs):
    lines = json.load(open(os.path.join(HERE, "lines.json"), encoding="utf-8")); have, notes = {}, {}; os.makedirs(OUT, exist_ok=True); index = os.path.join(OUT, "index.json"); report = os.path.join(HERE, "takes.json")
    if os.path.exists(index):
        for pack, at in json.load(open(index)).items():
            b = open(os.path.join(OUT, pack + ".bin"), "rb").read(); have.update({k: b[a:a + n] for k, (a, n) in at.items()})
    if os.path.exists(report): notes = {n["ids"][0]: n for n in json.load(open(report))}
    for run in runs:
        clips, said = read(run); have.update({line_key(lines[i]): c for i, c in clips.items() if i < len(lines)}); notes.update({n["ids"][0]: n for n in said if n["ids"][0] < len(lines)}); print(run, len(clips), "clips")
    packs, new = collections.defaultdict(bytearray), collections.defaultdict(dict); missing = []
    for l in lines:
        k, p = line_key(l), l.get("pack") or l["who"]
        if k in new.get(p, {}): continue
        if k not in have: missing.append(l["id"]); continue
        new[p][k] = [len(packs[p]), len(have[k])]; packs[p] += have[k]
    for p, b in packs.items(): open(os.path.join(OUT, p + ".bin"), "wb").write(b)
    json.dump(new, open(index, "w"), separators=(",", ":")); json.dump(sorted(notes.values(), key=lambda n: n["ids"][0]), open(report, "w"), indent=0)
    print(sum(map(len, new.values())), "lines in", round(sum(map(len, packs.values())) / 1e6, 1), "MB; missing", missing)

main(sys.argv[1:])
