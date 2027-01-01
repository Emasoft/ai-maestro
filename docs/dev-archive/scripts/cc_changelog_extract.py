import re, json, collections
D='~/ai-maestro/docs_dev/'
t=open(D+'cc-changelog-full.md').read()
covered={224,232,233,234,235,236,246,248,251}
parts=re.split(r'<Update label="([0-9.]+)"[^>]*>',t)
out=[];cnt=collections.OrderedDict()
for i in range(1,len(parts),2):
    v=parts[i]; n=int(v.split('.')[2])
    if not(n>=259 or (222<=n<=258 and n not in covered)): continue
    body=parts[i+1].split('</Update>')[0]
    bl=[];
    for ln in body.split('\n'):
        m=re.match(r'^  \* (.*)',ln)
        if m: bl.append(m.group(1))
        elif bl and ln.startswith('    ') : bl[-1]+=' '+ln.strip()
    cnt[v]=len(bl)
    for k,b in enumerate(bl,1): out.append({"id":f"v{v}-{k}","text":b})
with open(D+'cc-changelog-items.jsonl','w') as f:
    for o in out: f.write(json.dumps(o,ensure_ascii=False)+'\n')
print(dict(cnt)); print('total',len(out),sum(cnt.values()))
