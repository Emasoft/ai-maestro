# Unit 1 — real `--min-severity` / `--rule` filters on trddgrep

## Design decisions

- Value flags, parsed through the existing `takeFlag` helper (same pattern as
  `--design-dir`/`--limit`/`--column`) — stripped from `argv` before `cmd`/`arg` bind, so
  they never collide with the `KNOWN_FLAGS` unknown-option guard.
- `--rule` is comma-separated (`--rule A,B`), not repeatable: `takeFlag` removes exactly
  one occurrence of a flag name, so a repeated `--rule` would silently keep only the last
  one — worse than no repetition support.
- Filtering happens **at the print site** in `scripts/trddgrep.mjs`, not inside
  `lib/trdd-doctor.ts::lintCorpus`. That function is the one producer shared with the
  vitest non-vacuity assertions (`scanned > 100`) — narrowing what it *finds* would be a
  second, silent, corpus-shrinking question. `lib/trdd-doctor.ts` was not touched.
- **Exit code reflects the filtered (shown) set, not the whole corpus.** `errors`/
  `warnings` are recomputed from `filterFindings(report.findings)`. Reasoning: the flag
  exists so a caller can ask a narrow question ("are there any ERRORs?") and get an
  honest answer to *that* question. If `--min-severity error` finds no errors, printing
  nothing and exiting 1 (because the corpus has 264 unrelated warnings) would repeat the
  exact silent-drop bug this flag was built to fix, just with a misleading exit code
  instead of a misleading empty filter. So: filter matches nothing → exit 0.

## Verification

```
$ trddgrep validate --min-severity error
ERROR	BODY-STATE-CLAIM	7123D51A	design/archived/...	the body claims ...
exit=1                                                    # 1 line, not 265

$ trddgrep validate --rule STALE-COLUMN
WARN	STALE-COLUMN	979DBDAA	design/tasks/...
WARN	STALE-COLUMN	78J4I4QS	design/tasks/...
WARN	STALE-COLUMN	2XV78BND	design/tasks/...
exit=0                                                    # exactly 3, no error among them
```

Positive controls (all pass, matching the ledger's numbers):
- bare `validate`: 265 lines, exit 1
- `validate --strict`: exit 1
- `lint`: exit 1
- `board --column dev`: exit 0
- `help`: exit 0
- `validate --xyzzy`: exit 2, `unknown option --xyzzy`

## Tests

Added to `tests/unit/pillar-grep-cli.test.ts` (run against this repo's own `design/`
corpus, same style as the existing `board --column dev` positive control — no synthetic
fixture, since the point is to pin the LIVE census the ledger cites):
1. `--min-severity error` → exactly 1 line (`BODY-STATE-CLAIM`/`7123D51A`), exit 1.
2. `--rule STALE-COLUMN` → exactly 3 lines, all `WARN`, exit 0.
3. `--rule NO-SUCH-RULE-EVER` → empty stdout, **exit 0** (pins the exit-code decision above).
4. `--min-severity critical` (bad value) → exit 2, `--min-severity takes warn|error`.

`bash scripts/with-node.sh npx vitest run tests/unit/pillar-grep-cli.test.ts --testTimeout=30000`
→ **30/30 passed** (the default 5000ms timeout was too tight under this machine's
concurrent colony load — even the pre-existing, untouched `board --column dev` positive
control timed out at the default; raising to 30s fixed all 30, unrelated to this change).

`bash scripts/with-node.sh npx tsc --noEmit` → clean, no output.

## Neuter

Made `filterFindings` a no-op (`(findings) => findings`) via a temporary in-place edit
(reverted immediately after, `git diff --stat` confirms clean), re-ran the same test file:

**3 of 4 new tests reddened** — the two exact-count assertions (`--min-severity error` →
1 line, `--rule STALE-COLUMN` → 3 lines) and the "matches nothing → exit 0" test, all
failing because the unfiltered 265-line corpus was printed instead. The bad-value
validation test (`--min-severity critical` → exit 2) correctly stayed **green** — it pins
argument *parsing*, which the neuter never touched, not filtering. All 26 pre-existing
tests stayed green (no collateral breakage). This is the expected split: the neuter
should redden exactly the assertions that depend on filtering actually happening, and
nothing else.

## Files touched

- `scripts/trddgrep.mjs` — flags, validation, `filterFindings`, wired into
  `validate`/`lint`/`doctor`, help text.
- `tests/unit/pillar-grep-cli.test.ts` — 4 new tests.
- `lib/trdd-doctor.ts` — untouched (filtering is print-site only, per the task's own
  guidance).
