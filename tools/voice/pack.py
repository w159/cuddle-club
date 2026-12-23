"""Puts recorded clips into the game. Usage: python3 tools/voice/pack.py <run id of the voices workflow> [more run ids]
Needs the gh command. Clips already in game/voice are kept unless a run has a new one; clips whose line is gone are dropped.
A letters file with nothing new is left as it is, even when a clip moved to a newer file (letters-love-4), because it may be on an iPad already.
"""
import base64, collections, concurrent.futures, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "../../game/voice"); REPO = "w159/cuddle-club"
api = lambda path: subprocess.run(["gh", "api", f"repos/{REPO}/actions/{path}"], capture_output=True).stdout.decode("utf8", "replace")  # a job stopped before it began has no log

def line_key(l):  # the same as lineKey in game/voice.js
    t = re.sub(r"<[^>]*>", "", l.get("key") or l["text"]).lower().replace("&amp;", "and"); return l["who"] + ":" + re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", t)).strip()

def read(run):
    """The clips and the notes on them from every finished job of a run."""
    jobs = [j["id"] for j in json.loads(api(f"runs/{run}/jobs?per_page=100"))["jobs"] if j["name"].startswith("make") and j["status"] == "completed"]; best = {}
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        for log in ex.map(lambda i: api(f"jobs/{i}/logs"), jobs):
            parts, note = collections.defaultdict(dict), {}
            for l in log.splitlines():
                l = re.sub(r"^\S+Z ", "", l); m = re.match(r"OUT (\d+)\.mp3 (\d+) (\S+)$", l)
                if m: parts[int(m[1])][int(m[2])] = m[3]
                elif l.startswith("LINE {"): n = json.loads(l[5:]); note.update({i: n for i in n["ids"]})
            for i, p in parts.items():  # when several machines said the same line, the best take is kept
                n = note.get(i)
                if n and (i not in best or (n["bad"], -n["like"]) < (best[i][1]["bad"], -best[i][1]["like"])): best[i] = (base64.b64decode("".join(p[k] for k in sorted(p))), n)
    return {i: c for i, (c, n) in best.items()}, [n for c, n in best.values()]

def main(runs):
    lines = json.load(open(os.path.join(HERE, "lines.json"), encoding="utf-8")); have, notes, was, files = {}, {}, {}, {}; os.makedirs(OUT, exist_ok=True); index = os.path.join(OUT, "index.json")
    if os.path.exists(index):
        for pack, at in json.load(open(index)).items():
            b = open(os.path.join(OUT, pack + ".bin"), "rb").read(); was[pack], files[pack] = at, b; have.update({k: b[a:a + n] for k, (a, n) in at.items()})
    for run in runs:
        clips, said = read(run); have.update({line_key(lines[i]): c for i, c in clips.items() if i < len(lines)}); notes.update({n["ids"][0]: n for n in said if n["ids"][0] < len(lines)}); print(run, len(clips), "clips")
    packs, new = collections.defaultdict(bytearray), collections.defaultdict(dict); missing = []
    for l in lines:
        k, p = line_key(l), l.get("pack") or l["who"]
        if k in new.get(p, {}): continue
        if k not in have: missing.append(l["id"]); continue
        new[p][k] = [len(packs[p]), len(have[k])]; packs[p] += have[k]
    for p, at in was.items():
        if p.startswith("letters-") and p in new and set(new[p]) <= set(at) and all(have[k] == files[p][at[k][0]:sum(at[k])] for k in new[p]): packs[p], new[p] = files[p], {k: at[k] for k in at if k in new[p]}
    for p, b in packs.items(): open(os.path.join(OUT, p + ".bin"), "wb").write(b)
    json.dump(new, open(index, "w"), separators=(",", ":"))
    for n in notes.values():
        if n["bad"] >= .5: print("listen to this one:", n["ids"], n["text"], "| heard:", n["heard"])
    print(sum(map(len, new.values())), "lines in", round(sum(map(len, packs.values())) / 1e6, 1), "MB; missing", missing)

main(sys.argv[1:])
