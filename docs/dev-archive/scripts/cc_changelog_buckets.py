import json,re,collections
D='~/ai-maestro/docs_dev/'
M={'subagent/agent frontmatter':'subagents','forks':'subagents','background agents':'subagents','env vars':'settings','permissions':'settings','headless/print mode':'cli','sessions':'cli','resume':'cli','remote control':'cli'}
m=lambda l:M.get(l,l)
text={}
for l in open(D+'cc-changelog-items.jsonl'):
    o=json.loads(l); text[o['id']]=o['text']
cl={x['id']:x for x in json.load(open(D+'cc-changelog-classified.json'))}
runner={}
for l in open('/tmp/qs-out.txt'):
    r=re.match(r'\?[0-9.]+\s+(.+?) \(or (.+?)\)\s+(v\S+)',l)
    if r: runner[r.group(3)]=r.group(2)
CATCH={'bugfix-only','ui-only'}
b=collections.OrderedDict((k,[]) for k in 'hooks subagents plugins settings cli skills mcp ui-only bugfix-only'.split())
moved=0
for i,x in cl.items():
    lab=m(x['label'])
    if x['confidence']<0.6 and lab in CATCH and i in runner and m(runner[i]) not in CATCH:
        lab=m(runner[i]); moved+=1
    b[lab].append(i)
n=len(cl)
o=['# CC changelog buckets (2.1.222-2.1.287 subset)\n',
 f'Total bullets: {n}. Counts: '+', '.join(f'{k} {len(v)}' for k,v in b.items())+'\n',
 f'Receipt: 2243 scanned, 485 low-confidence, 60.1s, jev 1.3M tok ($0.0540), via openrouter. Raw: cc-changelog-classified.json.',
 f'Note: qs split labels at commas, so sub-labels were merged (forks/background agents->subagents; env vars/permissions->settings; sessions/resume/remote control->cli). Low-confidence (<0.6) items labelled bugfix-only/ui-only were moved to their qs runner-up label when it was a specific bucket ({moved} moved).',
 'Versions included: 2.1.259-2.1.287, plus 2.1.222-2.1.258 not mentioned in design/ (excluded as covered: 224,232-236,246,248,251).\n']
for k,v in b.items():
    o.append(f'\n## {k} ({len(v)})\n')
    for i in v: o.append(f'- {i}: {text[i]}')
open(D+'cc-changelog-buckets.md','w').write('\n'.join(o)+'\n')
print({k:len(v) for k,v in b.items()},moved)
