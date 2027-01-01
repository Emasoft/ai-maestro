"""Token grep for bullets with p>=0.6 on any pass-2 question. Writes /tmp/cov-grep.json."""
import json, re, subprocess, collections
hits = json.load(open("/tmp/cov-hits.json"))
txt = {}
for p in ["~/ai-maestro/docs_dev/cc-changelog-items.jsonl", "/tmp/cc-skipped.jsonl"]:
    for l in open(p):
        o = json.loads(l); txt[o["id"]] = o["text"]
ROOT = "~/ai-maestro/"
DIRS = [ROOT+d for d in ["lib","services","app","components","server.mjs","scripts",".claude/agents",".claude/skills",".claude/scripts","rules"]]
cache = {}
def grep(tok):
    if tok in cache: return cache[tok]
    r = subprocess.run(["grep","-rnF","-m3","--include=*.ts","--include=*.tsx","--include=*.mjs","--include=*.cjs","--include=*.sh","--include=*.md","--include=*.json","--","."+"" if False else tok]+DIRS, capture_output=True, text=True)
    cache[tok] = [x for x in r.stdout.splitlines() if "/worktrees/" not in x][:3]
    return cache[tok]
GENERIC = {"claude","/clear","/compact","/model","/resume","/help","Esc","Enter","Ctrl+C","Tab","/exit","/config","/doctor","/plugin","/agents","/hooks","/mcp","/status","/context","/usage","/permissions","/rewind","/memory","/skills","/review","/init"}
out = {}
for i, qs in hits.items():
    toks = [t.strip() for t in re.findall(r'`([^`]{3,80})`', txt[i])]
    toks = [t for t in dict.fromkeys(toks) if t not in GENERIC]
    found = {}
    for t in toks[:8]:
        if re.search(r'\s', t) and not t.startswith(("claude ","--")): continue
        h = grep(t.split()[0] if t.startswith("claude ") and False else t)
        if h: found[t] = h
    out[i] = {"q": qs, "toks": toks[:8], "found": found}
json.dump(out, open("/tmp/cov-grep.json","w"), indent=0)
c = collections.Counter("found" if v["found"] else ("notok" if not v["toks"] else "miss") for v in out.values())
print(c)
