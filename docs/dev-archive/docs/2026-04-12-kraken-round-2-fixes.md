# Round 2 Batch Script Fixes — Kraken Report

**Date:** 2026-04-12
**Agent:** Kraken (Opus 4.6, implementation mode)
**Target:** `scripts_dev/fix-claude-pollution-round-2/apply.sh`
**Audit source:** `docs_dev/2026-04-12-batch-round-2-audit.md`
**Constraint:** Do NOT execute `--apply`. Dry-run only.

## Summary

All 5 targeted fixes applied to `apply.sh`. `revert.sh` was NOT touched —
none of the fixes required it. Dry-run passes with exit 0. All 6
verification grep counts match or exceed requirements.

## Fixes Applied

### Fix 1 — S1.1 (CRITICAL): `mkdir(parents=True, ...)`

Both OP-R2-3 Python heredocs now contain a `text.replace()` line that
rewrites the nearby `.mkdir(exist_ok=True)` call to
`.mkdir(parents=True, exist_ok=True)` before the final write-back.

- **finalize-session heredoc** (apply.sh ~line 499-502): rewrites
  `rechecker_dir.mkdir(exist_ok=True)` →
  `rechecker_dir.mkdir(parents=True, exist_ok=True)`.
- **log-subagent-tokens heredoc** (apply.sh ~line 568-571): rewrites
  `log_dir.mkdir(exist_ok=True)` →
  `log_dir.mkdir(parents=True, exist_ok=True)`.

Both replacements are idempotent (string replace — no-op if upstream
already has `parents=True`).

**Why this matters:** the new path is `Path(os.environ["CLAUDE_PROJECT_DIR"]) / "reports_dev" / "rechecker"`. The `reports_dev/` intermediate
component is gitignored and will not pre-exist in a fresh clone. Without
`parents=True`, the hook crashes with `FileNotFoundError` on first
invocation.

### Fix 2 — S2.1: README.md patch block

Added a new Python heredoc between the log-subagent-tokens heredoc and
the existing SKILL.md block (apply.sh ~line 590-622). It rewrites two
patterns in `README.md`:

1. `.rechecker/` → `reports_dev/rechecker/`
2. `` `.rechecker` `` → `` `reports_dev/rechecker` ``

The `git add -u` list at apply.sh ~line 670 now includes `README.md` in
addition to the 4 existing targets.

**Upstream audit (3.2.17 cache):** README.md at lines 140, 146, 187
contains 3 `.rechecker/` references — all matched by the rewriter.

### Fix 3 — S4.1: rewriters exit 3 on zero match

All THREE OP-R2-3 Python heredocs (finalize-session, log-subagent-tokens,
README.md) now check `if text == original:` at the end, and if nothing
changed, write a specific error message to stderr and `sys.exit(3)`. The
outer shell's `set -e` catches exit 3 and aborts the operation with
clear diagnostics before any commit is attempted.

This replaces the previous `print("no changes...")` paths which
silently returned 0 and caused the later verification step to report a
misleading "FAIL-VERIFY" when the real failure was "FAIL-PATCH".

### Fix 4 — S2.3: git fast-forward on re-run

After the existing `git fetch --depth 50 origin` at apply.sh line 433,
added a 10-line block (lines 434-444) that:

1. Resolves the default branch via `git symbolic-ref refs/remotes/origin/HEAD`
2. `git checkout <default_branch>`
3. `git pull --ff-only origin <default_branch>`

All three steps are wrapped with `|| warn "fast-forward failed — local
commits may diverge"` so a local divergence (e.g. our own fix commit
from a prior run) does not block the pipeline. The soft-fail is
intentional per the audit's recommendation.

### Fix 5 — S2.2 verification: log-stop-failure.py is already clean

**Verification method:** Grep for `\.rechecker` in
`~/.claude/plugins/cache/emasoft-plugins/rechecker-plugin/3.2.17/` (the
highest cached version).

**Result:**

```
skills/recheck/SKILL.md:58:Reports: .rechecker/reports/<UUID>/
scripts/finalize-session.py:41:    rechecker_dir = Path(".rechecker")
scripts/log-subagent-tokens.py:6:Appends a record to .rechecker/subagent-tokens.jsonl.
scripts/log-subagent-tokens.py:77:    # Append to .rechecker/subagent-tokens.jsonl in the project dir.
scripts/log-subagent-tokens.py:82:        log_dir = Path(project_dir) / ".rechecker"
.gitignore:2:.rechecker/
README.md:140..146..187: (3 matches — addressed by Fix 2)
CHANGELOG.md:216..441..625: (3 matches — historical, leave alone)
```

**`scripts/log-stop-failure.py`: 0 matches.** Same for
`count-tokens.py`, `triage.py`, `publish.py` — all 0 matches. The audit's
S2.2 assumption holds: no additional Python script needs patching. Fix 5
is a no-op (verification only, no code change).

`.gitignore` keeps the `.rechecker/` entry — harmless because the new
`reports_dev/rechecker/` is already gitignored by `reports_dev/`.

`CHANGELOG.md` matches are historical records ("Add cleanup step",
"Exclude report files") — rewriting them would falsify history. Leave
alone.

## Files Modified

- `scripts_dev/fix-claude-pollution-round-2/apply.sh` (sole target)

**Not modified:** `revert.sh`, `README.md` (the round-2 one), any
round-1 files.

## Verification Results

```
bash -n apply.sh                                           → exit 0 (SYNTAX_OK)
bash apply.sh --dry-run                                    → exit 0 (all OPs listed)
grep -c "parents=True" apply.sh                            → 4  (≥2 required)
grep -c "README.md" apply.sh                               → 7  (new block + git-add line)
grep -c "sys.exit(3)" apply.sh                             → 4  (3 new rewriters + 1 pre-existing)
grep -c "ff-only" apply.sh                                 → 1  (the new fast-forward)
```

Notes:
- `parents=True` count is 4 = 2 replacement source strings + 2 comment
  references. Requirement was ≥2.
- `sys.exit(3)` count is 4. The 3 new exits live in finalize-session,
  log-subagent-tokens, and README.md rewriters. The 4th is the
  pre-existing one in OP-R2-2's commit SKILL.md rewriter (unchanged).

## Constraints Respected

- Did NOT execute `apply.sh --apply`.
- Did NOT touch round-1 scripts at `scripts_dev/fix-claude-pollution/`.
- Did NOT add `@ts-ignore` or suppressions.
- Did NOT touch `revert.sh`.
- Preserved existing dry-run / --apply toggle behavior.
- All 3 new Python heredocs use `<<'PYEOF'` (single-quoted) to prevent
  shell variable expansion.

## Next Step for Operator

Run `bash scripts_dev/fix-claude-pollution-round-2/apply.sh --apply` when
ready. The dry-run output already shows all 12 OP-R2-1 moves, the
OP-R2-2 SKILL.md patch, and the full OP-R2-3 pipeline will execute.
