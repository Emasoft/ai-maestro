#!/bin/bash
# TRDD-601KG45D step 3 — the measurement. Runs the pty suite N times, keeps the FULL log of
# every run (batches A and C kept none, which is why nobody can now say what their three
# presumed timeouts looked like), and prints one line per run.
#
# The verdict line greps the shim's own note out of a failure, so a truncation reports the
# byte length the gate handed `jq -Rnc` in the same line that says it failed.
set -u
N="${1:-30}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
TS="$(date +%Y%m%d_%H%M%S%z)"
OUT="$DIR/reports/601kg45d-shim/$TS-batch"
mkdir -p "$OUT"
cd "$DIR" || exit 2
for i in $(seq 1 "$N"); do
  log="$OUT/run-$(printf '%03d' "$i").log"
  bash scripts/with-node.sh npx vitest run tests/unit/maestro-sudo-gate-pty.test.ts > "$log" 2>&1
  rc=$?
  if [ "$rc" -eq 0 ]; then
    echo "run $i PASS"
  else
    # STRIP ANSI FIRST. vitest colours its output, so escape sequences sit between `pty > `
    # and the test name and between the words of the note — both greps came back EMPTY against
    # a real failing log until this was added, which is what the N=1 positive control caught.
    plain="$(sed 's/\x1b\[[0-9;]*m//g' "$log")"
    # ALL notes, never `head -1`. Passing tests emit none (measured: 0 in a green run, 1 in a
    # neutered one), so every note here belongs to a FAILED test — but P3, P8x2 and P9x2 all
    # carry a `diagnose()` message, so a run where two of them fail has two notes and `head -1`
    # picks one arbitrarily. That would attribute a length to the wrong test, which is the one
    # error this instrument exists to make impossible.
    # BOTH halves of diagnose(), and NO `sort -u`. The message is `<position> · jq -Rnc stdin:
    # <N>`; grepping only the jq half threw away the position classification the card spent
    # seven revisions building. And `sort -u` collapsed two DIFFERENT failing tests that
    # recorded the same length into one line — on a card with n=3 truncations total, losing
    # the fact that two independent gate runs both truncated is the expensive kind of tidy.
    pos="$(printf '%s' "$plain" | grep -oE '(TAIL|LEADING|INTERIOR|AMBIGUOUS)[^·]*' | tr '\n' '|')"
    note="$(printf '%s' "$plain" | grep -o 'jq -Rnc stdin: [^·"]*' | tr '\n' '|')"
    note="${pos:+$pos }${note}"
    names="$(printf '%s' "$plain" | grep -o 'pty > P[0-9a-z]*' | sed 's/pty > //' | sort -u | tr '\n' ' ')"
    echo "run $i FAIL rc=$rc [$names] ${note:-<no shim note in output>} log=$log"
  fi
done
echo "batch done: $OUT"
