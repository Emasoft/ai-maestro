"""Stage B coverage table for TRDD-2PFVKO7P. Builds docs_dev/cc-align-coverage.jsonl."""
import re, json, glob, os, collections
D = "~/ai-maestro/docs_dev/"
V = {"2.1.224","2.1.232","2.1.233","2.1.234","2.1.235","2.1.236","2.1.246","2.1.248","2.1.251"}

# 1. bullets: 2243 from items.jsonl + 384 skipped re-extracted from the changelog
bullets = {}
for l in open(D+"cc-changelog-items.jsonl", encoding="utf-8"):
    o = json.loads(l); bullets[o["id"]] = {"text": o["text"], "bucket": None}
cur = None; n = collections.Counter(); nskip = 0
for line in open(D+"cc-changelog-full.md", encoding="utf-8"):
    m = re.match(r'<Update label="([\d.]+)"', line)
    if m: cur = m.group(1); continue
    if line.startswith("</Update"): cur = None; continue
    if cur in V and re.match(r'\s*[*-] ', line):
        n[cur] += 1; nskip += 1
        bullets[f"v{cur}-{n[cur]}"] = {"text": re.sub(r'^\s*[*-] ', '', line).strip(), "bucket": "skipped-versions"}
# buckets from cc-changelog-buckets.md
b = None
for line in open(D+"cc-changelog-buckets.md", encoding="utf-8"):
    m = re.match(r'## ([\w-]+) \(\d+\)', line)
    if m: b = m.group(1); continue
    m = re.match(r'- (v2\.1\.\d+-\d+):', line)
    if m and m.group(1) in bullets: bullets[m.group(1)]["bucket"] = b
assert nskip == 384, nskip
assert all(v["bucket"] for v in bullets.values())
shortid = {}
for i in bullets:
    mm = re.match(r'v2\.1\.(\d+)-(\d+)$', i); shortid[(mm.group(1), mm.group(2))] = i

# 2. parse reports into blocks
IDRE = re.compile(r'(?<![\d.])(?:v?2\.1\.)?(\d{3})-(\d{1,3})(?![\d])')
VW = re.compile(r'\b(ADOPT|DEFER|REMOVE-WORKAROUND|NOT-APPLICABLE|N/A)\b')
rank = {"individual-verdict": 4, "inferred": 3, "grouped-verdict": 2, "hand-narrowed": 1, "filter-dropped": 0}
rows = {}
def put(i, status, verdict, ev, rep):
    if i not in rows or rank[status] > rank[rows[i]["status"]]:
        rows[i] = {"id": i, "bucket": bullets[i]["bucket"], "status": status, "verdict": verdict, "evidence": f"{rep}: {ev}"[:300]}
for f in sorted(glob.glob(D+"cc-align-stage2-*.md")):
    rep = os.path.basename(f)
    if rep.endswith("spec.md"): continue
    blocks = []; sec = ""; cur = None
    for line in open(f, encoding="utf-8"):
        s = line.rstrip("\n")
        if re.match(r'#{1,2} ', s): sec = s; cur = None; continue
        if not s.strip(): cur = None; continue
        if re.match(r'(#{3,} |\s{0,1}[-*] |\d+\. |\|)', s) or cur is None:
            cur = {"sec": sec, "text": s}; blocks.append(cur)
        else: cur["text"] += " " + s.strip()
    for blk in blocks:
        t = blk["text"]; ids = []
        for m in IDRE.finditer(t):
            k = (m.group(1), m.group(2))
            if k in shortid and shortid[k] not in ids: ids.append(shortid[k])
        if not ids: continue
        vm = VW.search(t) or VW.search(blk["sec"])
        verdict = vm.group(1).replace("N/A", "NOT-APPLICABLE") if vm else None
        if len(ids) <= 3 and re.search(r'dropped|not shortlisted', t, re.I) and not VW.search(t):
            for i in ids: put(i, "filter-dropped", "NOT-APPLICABLE", t[:150], rep)
            continue
        if verdict is None and len(ids) >= 4 and 'Count' not in blk['sec']: verdict = 'NOT-APPLICABLE'
        if verdict is None: continue
        inferred = "INFERRED" in t
        for i in ids:
            if len(ids) <= 2 and len(t) > 60: st = "inferred" if inferred else "individual-verdict"
            else: st = "grouped-verdict"
            put(i, st, verdict, t[:200], rep)
# skipped-versions: use saved qs scores to separate filter-dropped from hand-narrowed
sc = {}
for k in "1234":
    p = f"/tmp/qs{k}.json"
    if os.path.exists(p):
        d = json.load(open(p))
        for r in (d if isinstance(d, list) else d.get("results", d.get("items", []))):
            if isinstance(r, dict) and "id" in r:
                sc[r["id"]] = max(sc.get(r["id"], 0), r.get("p", r.get("probability", r.get("score", r.get("confidence", 0)))) or 0)
final = []
for i, bl in bullets.items():
    if i in rows: final.append(rows[i]); continue
    if bl["bucket"] == "skipped-versions" and sc:
        st = "hand-narrowed" if sc.get(i, 0) >= 0.4 else "filter-dropped"
        ev = f"skipped-versions: qs max p={sc.get(i,0):.2f}, {'shortlisted, no verdict listed' if st=='hand-narrowed' else 'below 0.4 in all runs'}"
    elif bl["bucket"] == "bugfix-only":
        st = "filter-dropped"; ev = "bugfix-only: not named in the stage-2 bugfix report (keyword/qs triage, ids not enumerated)"
    else:
        # reports give dropped counts but not ids, so shortlisted vs dropped cannot be told apart: treat as no verdict recorded
        st = "hand-narrowed"; ev = "not named in the bucket report; report gives only counts, so qs-dropped vs shortlisted-without-verdict is indistinguishable"
    final.append({"id": i, "bucket": bl["bucket"], "status": st, "verdict": "NOT-APPLICABLE" if i and st=="filter-dropped" and bl["bucket"]!="bugfix-only" else None, "evidence": ev})
with open(D+"cc-align-coverage.jsonl", "w", encoding="utf-8") as fo:
    for r in final: fo.write(json.dumps(r, ensure_ascii=False) + "\n")
c = collections.Counter((r["bucket"], r["status"]) for r in final)
sts = sorted(rank, key=lambda s: -rank[s])
print("bucket", *sts, "total", sep="\t")
for bk in sorted({r["bucket"] for r in final}):
    vals = [c[(bk, s)] for s in sts]; print(bk, *vals, sum(vals), sep="\t")
tot = [sum(c[(bk, s)] for bk in {r["bucket"] for r in final}) for s in sts]
print("ALL", *tot, sum(tot), sep="\t"); assert sum(tot) == len(bullets) == 2243 + 384 == len(final), (sum(tot), len(bullets))
