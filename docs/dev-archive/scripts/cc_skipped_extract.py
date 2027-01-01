import re, json, collections
V = {"2.1.224","2.1.232","2.1.233","2.1.234","2.1.235","2.1.236","2.1.246","2.1.248","2.1.251"}
cur = None; n = collections.Counter(); out = []
for line in open("~/ai-maestro/docs_dev/cc-changelog-full.md", encoding="utf-8"):
    m = re.match(r'<Update label="([\d.]+)"', line)
    if m: cur = m.group(1); continue
    if line.startswith("</Update"): cur = None; continue
    if cur in V and re.match(r'\s*[*-] ', line):
        n[cur] += 1
        out.append({"id": f"v{cur}-{n[cur]}", "text": re.sub(r'^\s*[*-] ', '', line).strip()})
with open("/tmp/cc-skipped.jsonl", "w") as f:
    for o in out: f.write(json.dumps(o) + "\n")
for v in sorted(n): print(v, n[v])
print("total", len(out))
