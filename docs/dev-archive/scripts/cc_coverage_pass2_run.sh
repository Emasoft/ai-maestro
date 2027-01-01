#!/bin/bash
# Runs the 6 single-question quicksilver filters over the stage-B candidates; records exit codes.
set -u
python3 - <<'PY'
import json
D="~/ai-maestro/docs_dev/"
b={json.loads(l)["id"]:json.loads(l)["text"] for l in open(D+"cc-changelog-items.jsonl")}
import re,sys
# skipped bullets: re-extract via coverage rows' ids is not enough; reuse /tmp/cc-skipped.jsonl
for l in open("/tmp/cc-skipped.jsonl"):
    o=json.loads(l); b[o["id"]]=o["text"]
n=0
with open("/tmp/cov-cand.jsonl","w") as f:
    for l in open(D+"cc-align-coverage.jsonl"):
        r=json.loads(l)
        if r["bucket"]!="bugfix-only" and r["status"]!="individual-verdict":
            f.write(json.dumps({"id":r["id"],"text":b[r["id"]]})+"\n"); n+=1
print("candidates",n)
PY
QS="node $HOME/.claude/skills/quicksilver/scripts/qs.mjs"
i=0
while IFS= read -r q; do
  i=$((i+1))
  $QS filter "$q" --items /tmp/cov-cand.jsonl --threshold 0.5 --save /tmp/cov-q$i.json > /tmp/cov-q$i.out 2>&1
  echo "q$i exit=$? :: $q :: $(tail -1 /tmp/cov-q$i.out)"
done <<'Q'
Does this change add or rename a claude CLI flag, subcommand or environment variable?
Does this change add or rename a settings.json key, hook event or hook field?
Does this change alter subagent or agent frontmatter, or how subagents start, stop or report?
Does this change alter the format of session transcript (.jsonl) files or session ids?
Does this change alter a keyboard shortcut, or the text, prompts or menus shown on the terminal?
Does this change alter plugin or marketplace installation, validation or versioning?
Q
