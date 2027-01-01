"""Refined pass-2 check: precise identifiers (flags, env vars, camelCase keys, `claude <sub>`) + screen literals ai-maestro parses."""
import json, re, subprocess, collections
hits = json.load(open("/tmp/cov-hits.json"))
txt = {}
for p in ["~/ai-maestro/docs_dev/cc-changelog-items.jsonl", "/tmp/cc-skipped.jsonl"]:
    for l in open(p):
        o = json.loads(l); txt[o["id"]] = o["text"]
R = "~/ai-maestro/"
DIRS = [R+d for d in ["lib","services","app","components","server.mjs","scripts","rules",".claude/agents",".claude/skills",".claude/scripts"]]
cache = {}
def grep(tok):
    if tok not in cache:
        r = subprocess.run(["grep","-rnF","-m2","--include=*.ts","--include=*.tsx","--include=*.mjs","--include=*.cjs","--include=*.sh","--include=*.md","--","%s" % tok]+DIRS, capture_output=True, text=True)
        cache[tok] = [x.replace(R,"") for x in r.stdout.splitlines() if "/worktrees/" not in x and "/tailscale-skill/" not in x and "code-analysis-skill" not in x][:2]
    return cache[tok]
def precise(t):
    t = t.strip()
    if t.startswith("--") and re.fullmatch(r'--[a-z0-9-]+', t.split()[0]): return t.split()[0]
    if re.fullmatch(r'[A-Z][A-Z0-9_]{5,}', t): return t
    if re.fullmatch(r'[a-z]+[A-Z][A-Za-z0-9]+', t): return t
    if re.fullmatch(r'(Pre|Post)?[A-Z][a-z]+[A-Z][A-Za-z]+', t): return t
    if re.fullmatch(r'claude [a-z-]+( [a-z-]+)?', t): return t
    if re.fullmatch(r'[\w.-]+\.(json|md|jsonl|toml)', t): return t
    return None
SCREEN = ["retrying","attempt ","esc to interrupt","esc to cancel","enter to select","trust this folder","bypass permissions","shift+tab","exit and stop tasks","background work","abandon","do you want","❯","ctrl+c","ctrl+u","/exit","/compact","spinner","permission prompt","select menu","askuserquestion","numbered"]
out = {}
for i, qs in hits.items():
    t = txt[i]; low = t.lower()
    toks = []
    for m in re.findall(r'`([^`]{2,80})`', t):
        p = precise(m)
        if p and p not in toks: toks.append(p)
    found = {}
    for tk in toks[:6]:
        h = grep(tk.split(" ")[0] if False else tk)
        if h: found[tk] = h
    scr = [s for s in SCREEN if s in low]
    out[i] = {"q": qs, "toks": toks, "found": found, "screen": scr}
json.dump(out, open("/tmp/cov-grep2.json","w"))
c = collections.Counter(("found" if v["found"] else "") + ("+screen" if v["screen"] else "") or "none" for v in out.values())
print(c)
