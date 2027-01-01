# Round-2 Batch Authoring Process Log

**Date:** 2026-04-12
**Branch:** `feature/team-governance` at `360640dc`
**Author:** Claude Code (forked agent)
**Deliverable:** `scripts_dev/fix-claude-pollution-round-2/{apply.sh,revert.sh,README.md}`

## Summary

Authored a self-contained round-2 batch cleanup script that handles the
three remaining classes of `.claude/` pollution that round-1
(`scripts_dev/fix-claude-pollution/`) did not touch. The script runs cleanly
in `--dry-run` mode. The user runs `./apply.sh --apply` separately after
review. No `--apply` was executed by this authoring session.

## Operations in scope

| Op | Target | Risk | Status |
|----|--------|------|--------|
| OP-R2-1 | 12 sibling projects under `~/Code/` — move `.claude/chat_history/` to `reports_dev/chat-history-archive/` | LOW (atomic rename per project) | Dry-run verified |
| OP-R2-2 | `~/.claude/skills/commit/SKILL.md` step 5 — remove `$CLAUDE_PROJECT_DIR` reference, use `<project_root>` placeholder | LOW (single file edit, regex-verified) | Dry-run verified |
| OP-R2-3 | `rechecker-plugin` clone + patch `finalize-session.py` + `log-subagent-tokens.py` + `skills/recheck/SKILL.md`, bump version, commit | MEDIUM (git clone, multi-file Python regex patches) | Dry-run verified |

## Methodology

1. Read round-1's `apply.sh` to extract the helper function shapes
   (`record`, `backup_file`, `manifest_init`, `dryrun_note`, color helpers,
   `--dry-run`/`--apply` argument parsing, `verify_all`).
2. Reused those shapes verbatim in round-2's `apply.sh` (no `source`
   dependency — round-2 is self-contained so round-1 can be archived
   independently).
3. For each operation, read the target files to confirm the exact
   patterns being rewritten, then tested the Python regex on a `/tmp/`
   copy before putting it in `apply.sh`.
4. Ran `./apply.sh --dry-run` end-to-end and confirmed all three ops
   print their planned actions without mutation.

## Per-operation details

### OP-R2-1: Cross-project chat_history cleanup

**Files discovered:**

| Project | Exists? | `.claude/chat_history/` size | Git repo? | chat_history tracked? |
|---------|---------|------------------------------|-----------|----------------------|
| `llm-externalizer` | yes | 11 MB / 30 files | no | n/a |
| `SKILL_FACTORY` | yes | 21 MB / 41 files | yes | 0 tracked |
| `EMASOFT-INTEGRATOR-AGENT` | yes | 36 MB / 24 files | no | n/a |
| `EMASOFT-CODE-AUDITOR-AGENT` | yes | 60 MB / 27 files | no | n/a |
| `EMASOFT-ARCHITECT-AGENT` | yes | 17 MB / 14 files | no | n/a |
| `CLAUDE-PLUGIN-VALIDATION` | yes | 193 MB / 45 files | no | n/a |
| `token-reporter-plugin` | yes | 2 MB / 5 files | no | n/a |
| `EMASOFT-ASSISTANT-MANAGER` | yes | 66 MB / 10 files | no | n/a |
| `rechecker-plugin` | yes | 2.6 MB / 5 files | yes | 0 tracked |
| `EMASOFT-CHIEF-OF-STAFF` | yes | 61 MB / 13 files | no | n/a |
| `EMASOFT-PROGRAMMER-AGENT` | yes | 17 MB / 9 files | no | n/a |
| `EMASOFT-ORCHESTRATOR-AGENT` | yes | 13 MB / 10 files | no | n/a |

**Total disk reclaimed:** ~500 MB across 12 projects.

**Key findings:**

- All 12 projects exist. None are missing.
- None of the destinations (`reports_dev/chat-history-archive/`) exist yet
  — no merge conflicts.
- Only 2 projects are git repos (`SKILL_FACTORY` and `rechecker-plugin`).
- Neither git repo tracks `chat_history/` in the index, so the git-commit
  branch of OP-R2-1 is effectively a no-op on this host. The code path is
  still present for future-proofing in case `chat_history/` gets tracked
  elsewhere.

**Safety model:**

- Move stays inside the project (source → same project's `reports_dev/`).
- No cross-project data motion.
- Same filesystem = atomic `mv`.
- Destination-exists check aborts per-project (does not abort the whole
  script).
- Git commit uses `git add -u -- .claude/chat_history` — specific path
  only, never `-A`.
- No `git push`.

### OP-R2-2: Commit SKILL.md patch

**File:** `~/.claude/skills/commit/SKILL.md` (58 lines, pre-patch)

**Pre-patch step 5 (lines 41-45):**

```
5. **Generate reasoning (after each commit):**
   - Run: `bash "$CLAUDE_PROJECT_DIR/.claude/scripts/generate-reasoning.sh" <commit-hash> "<commit-message>"`
   - This captures what was tried during development (build failures, fixes)
   - The reasoning file helps future sessions understand past decisions
   - Stored in `.git/claude/commits/<hash>/reasoning.md`
```

**Problems with the original:**

1. Skills do not receive `$CLAUDE_PROJECT_DIR` from Claude Code — only
   hooks do. Using the env var in a skill is an authoring bug.
2. `.claude/scripts/generate-reasoning.sh` is inside the reserved
   `.claude/` directory, which the round-1 audit established as
   off-limits for non-Claude-Code artifacts.
3. The script doesn't exist on this host. `~/.claude/scripts/` contains
   `search-reasoning.sh` but not `generate-reasoning.sh`. Whatever writes
   reasoning files (if anything) is not wired up currently.

**Patch strategy:**

- Replace the entire step 5 block via a Python regex that matches from
  `5. **Generate reasoning (after each commit):**` up to (but not
  including) the next `\n## ` top-level heading.
- The new block uses `<project_root>` as a placeholder and documents
  that the orchestrator must pass the project directory as the first
  positional argument to the script.
- The new block also says: "if the generator script does not exist on
  the current machine, skip this step silently."
- A marker `# OP-R2-2 PATCHED` is embedded in an HTML comment inside
  the rewritten block for idempotency + verification.

**Regex sanity test:** Ran the full regex on a `/tmp/SKILL-test.md` copy.
Found exactly 1 match, produced exactly the expected output. Verified by
re-reading the patched file end-to-end.

**Gap:** `generate-reasoning.sh` itself is not patched because it doesn't
exist on this host. The process log explicitly records this gap, and the
`apply.sh` logs it to the manifest with status `script-missing` so
`revert.sh` ignores it correctly.

### OP-R2-3: Rechecker plugin patch

**Remote:** `[REDACTED EMAIL]:Emasoft/rechecker-plugin.git`
**Local clone dest:** `scripts_dev/fix-claude-pollution-round-2/role-plugin-clones/rechecker-plugin/`

**Pre-patch references found in 3.2.17 cache:**

1. `scripts/finalize-session.py:41` — `rechecker_dir = Path(".rechecker")`
   (bare relative path depending on shell cwd).
2. `scripts/log-subagent-tokens.py:81` — `project_dir = os.environ.get("CLAUDE_PROJECT_DIR", os.getcwd())`
   (getcwd fallback that violates fail-fast).
3. `scripts/log-subagent-tokens.py:82` — `log_dir = Path(project_dir) / ".rechecker"`.
4. `skills/recheck/SKILL.md:58` — `Reports: .rechecker/reports/<UUID>/`
   (human-facing docstring).
5. Docstrings and comments inside both .py files mentioning `.rechecker/`.

**Patches applied by `apply.sh`:**

| File | Pattern | Replacement |
|------|---------|-------------|
| `scripts/finalize-session.py` | `rechecker_dir = Path(".rechecker")` | `rechecker_dir = Path(os.environ["CLAUDE_PROJECT_DIR"]) / "reports_dev" / "rechecker"` |
| `scripts/log-subagent-tokens.py` | `project_dir = os.environ.get("CLAUDE_PROJECT_DIR", os.getcwd())` | `project_dir = os.environ["CLAUDE_PROJECT_DIR"]` |
| `scripts/log-subagent-tokens.py` | `project_dir = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()` | `project_dir = os.environ["CLAUDE_PROJECT_DIR"]` |
| `scripts/log-subagent-tokens.py` | `log_dir = Path(project_dir) / ".rechecker"` | `log_dir = Path(project_dir) / "reports_dev" / "rechecker"` |
| `skills/recheck/SKILL.md` | `.rechecker/reports/` | `reports_dev/rechecker/reports/` |
| (all files) | residual `".rechecker"`, `'.rechecker'`, `.rechecker/` | safety-net string replace |

**Why fail-fast not fallback:** Rechecker registers `StopFailure` and
`SubagentStop` hooks (per plugin.json entries across versions 3.2.14,
3.2.16, 3.2.17). Claude Code guarantees that hook scripts receive
`$CLAUDE_PROJECT_DIR` in the environment. `os.getcwd()` is the shell's
cwd which may be anywhere (especially for subagents running in random
working directories), so the fallback silently writes hook state to
unpredictable locations. `os.environ["CLAUDE_PROJECT_DIR"]` raises
`KeyError` on missing env var, which is the correct fail-fast behavior
per CLAUDE.md's "No error handling — let failures propagate" rule.

**The `except OSError: pass` wrapper in `log-subagent-tokens.py`**
intentionally does NOT catch `KeyError`, so a missing env var still
propagates and crashes the hook. The async fire-and-forget design only
suppresses filesystem errors (permission denied, ENOSPC), not
programming errors.

**Regex sanity test:** Ran each Python patch on `/tmp/` copies of both
scripts. Verified:

- `finalize-session.py:41` rewritten correctly, no residual `.rechecker`
  refs.
- `log-subagent-tokens.py` line 81 (getcwd fallback) + line 82 (log_dir)
  both rewritten correctly, no residual `.rechecker` refs.
- `except OSError: pass` still present (as intended — it catches fs
  errors, not env var errors).

## Verification pattern used

The apply.sh `verify_all()` function is gated by `MODE=="apply"`, so it's
skipped in dry-run. In apply mode it runs these checks for each op:

**OP-R2-1:** For each of 12 projects that exists, confirm:
- `.claude/chat_history/` is absent
- `reports_dev/chat-history-archive/` has ≥1 file OR both are absent
  (meaning the project was already clean)

**OP-R2-2:**
- `grep '$CLAUDE_PROJECT_DIR/.claude/scripts/'` → 0 hits
- `grep '# OP-R2-2 PATCHED'` → ≥1 hit

**OP-R2-3:** For the rechecker clone:
- `git log -1 --format=%s` contains `reports_dev/rechecker/`
- `grep -E '\.rechecker["/]'` on both .py files → 0 hits
- `grep 'Path(".rechecker")'` on both .py files → 0 hits

**Bug caught during authoring:** My first verification regex was
`\.rechecker["/` (missing closing `]`), which caused `grep -qE` to fail
with "Unmatched [". Fixed to `\.rechecker["/]` and verified with test
strings:
```
Path(".rechecker")         → MATCH (correct)
".rechecker/foo"           → MATCH (correct)
reports_dev/rechecker      → NOMATCH (correct)
.rechecker/subagent-tokens → MATCH (correct — would fail verification)
```

## Out of scope (explicit non-goals)

Per the authoring brief:

- The `generate-reasoning.sh` script itself is NOT patched — it doesn't
  exist on this machine. Only the SKILL.md documentation is updated.
- The orphan `.next.broken-1775970620/` directory (~717 MB) in the
  ai-maestro project is NOT deleted. Rule 0 forbids unauthorized deletes
  of uncommitted artifacts. It's mentioned in the apply.sh/README for
  follow-up.
- No round-1 operations are re-run. Round-1's backup tree and manifest
  are untouched.
- No `git push` anywhere. User runs `publish.py` separately for
  rechecker-plugin after reviewing the diff.
- No deletion of the `.claude/chat_history/` directories — they're moved
  into each project's own `reports_dev/chat-history-archive/`, staying
  inside the project so Rule 0 is trivially satisfied.

## Files created

| File | Size | Purpose |
|------|------|---------|
| `scripts_dev/fix-claude-pollution-round-2/apply.sh` | ~24 KB | Main batch script |
| `scripts_dev/fix-claude-pollution-round-2/revert.sh` | ~4 KB | Undo script |
| `scripts_dev/fix-claude-pollution-round-2/README.md` | ~9 KB | Usage docs |
| `docs_dev/2026-04-12-batch-round-2-authoring.md` | (this file) | Process log |

All deliverables are in gitignored directories (`scripts_dev/` and
`docs_dev/`), so no commit is produced by this authoring session.

## Dry-run output summary

```
==== apply.sh — .claude/ pollution cleanup ROUND 2 (mode: dryrun) ====
[INFO] project:   ~/ai-maestro
[INFO] code root: ~/Code
[INFO] timestamp: 20260412T170837

==== OP-R2-1: Move .claude/chat_history/ in 12 sibling projects ====
[DRY] ...12 planned moves, all 12 projects present, 0 conflicts...
[INFO] OP-R2-1 summary: 12 moved, 0 missing, 0 already-clean

==== OP-R2-2: Patch ~/.claude/skills/commit/SKILL.md ====
[DRY] would rewrite step 5 (reasoning generation)

==== OP-R2-3: Clone + patch rechecker-plugin ====
[DRY] would clone [REDACTED EMAIL]:Emasoft/rechecker-plugin.git
[DRY] would patch finalize-session.py, log-subagent-tokens.py, SKILL.md
[DRY] would bump plugin.json patch version
[DRY] would commit locally (no push)

==== Verification ====
[INFO] verification skipped in dry-run mode (nothing was changed)

==== Summary ====
[INFO] dry-run complete. Re-run with --apply to actually execute.
```

## Next actions for orchestrator

1. Review `scripts_dev/fix-claude-pollution-round-2/README.md` and
   `apply.sh`.
2. Run `./apply.sh --apply` (or `./apply.sh --apply --skip-clone` to
   skip rechecker).
3. Review the generated manifest + backup tree.
4. If OP-R2-3 was run and the commit looks good: `cd
   role-plugin-clones/rechecker-plugin/` and run `publish.py` separately
   to push and release a new version.
5. Optionally discuss the `.next.broken-*` orphan directory deletion
   separately (it's blocked by Rule 0 on this session).
