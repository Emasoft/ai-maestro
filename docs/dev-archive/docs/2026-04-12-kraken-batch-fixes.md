# Kraken Batch Script Fixes — 2026-04-12

Applied targeted fixes to `scripts_dev/fix-claude-pollution/apply.sh` and
`README.md` based on the code-review audit at
`docs_dev/2026-04-12-batch-script-audit.md`. The batch has not been run
yet; all edits are dry-run verified only. `revert.sh` was not touched.

## Task

Apply 6 fixes (numbered 1..6 in the orchestrator's brief — the skipped
numbering in the audit source is S1-1, S1-2, S2-2, S2-3, S2-4, S4-1)
across `apply.sh` + `README.md`:

1. **Fix 1 — S1-1**: stop corrupting `smart_exec.py` / generic non-hook
   `.py` files during OP-4's cwd-fallback rewrite
2. **Fix 2 — S1-2**: tighten the OP-1 post-apply verification regex so it
   no longer matches the backtick-quoted `` `mv` `` in the replacement text
3. **Fix 3 — S2-2**: correct the README's "12 entries" reference for
   `scen016-hidden` (actual count is 11, computed at runtime)
4. **Fix 4 — S2-4**: replace OP-4's `git add -A` with `git add -u <paths>`
   to comply with the never-git-add-all rule
5. **Fix 5 — S4-1**: extend OP-5 coverage from 6 to all 12 user-scope
   agents that share the same `$CLAUDE_PROJECT_DIR = /path/to/project`
   pattern
6. **Fix 6 — S2-3**: document the silent no-op on `pathfinder.md` which
   has no `## Codebase` block (leave the behavior as-is, add an
   inline comment for future maintainers)

Do NOT touch `revert.sh`. Do NOT run `--apply`. Do NOT commit (scripts_dev/
is gitignored). After every edit, verify bash syntax is still valid.

## Fixes Applied (6/6)

### Fix 1 — S1-1 (apply.sh lines 468-534)

Three coordinated changes to the OP-4 cwd-fallback pass:

- **Added** a `SKIP_BASENAMES = {"smart_exec.py", "docker_argv.py", "run_in_docker.py"}`
  early-exit at the top of the Python heredoc. Files with these basenames
  skip immediately with `sys.exit(0)` before any pattern substitution.
- **Removed** pat3 entirely (the bare `cwd = os.getcwd()` match). Its
  match set was over-broad: it hit function-parameter defaults and
  generic subprocess cwd derivations in non-hook scripts. A descriptive
  comment replaces the old pat3 block explaining why it was removed and
  why the remaining three patterns (pat1: dict.get fallback, pat2:
  dict.get or-fallback, pat4: Path.cwd()) are sufficient for every real
  hook-script case observed in the audit.
- **Narrowed** the outer file filter from
  `find ... | xargs -0 grep -l -E "os\.getcwd|Path\.cwd"` to
  `find ... | xargs -0 grep -l -E "hook_input|hook_data|sys\.stdin" | xargs -I{} grep -l -E "os\.getcwd|Path\.cwd" {}`
  — a two-step filter that only considers `.py` files that both (a)
  read hook input AND (b) mention cwd. Generic tools like
  `smart_exec.py` don't read `hook_input`, so they fall out of the
  filter naturally even without the SKIP_BASENAMES belt-and-braces.

  Side-check: BSD `xargs -I{}` with empty input is a no-op and exits 0,
  so the pipeline handles the "no matching files" case correctly.

### Fix 2 — S1-2 (apply.sh line ~799)

Replaced the OP-1 post-apply verification regex:

```
before:  grep -qE '(^| |`)mv( |`)' "${scen016}"
after:   grep -qE '(^| )mv [^` ]'  "${scen016}"
```

The new pattern requires `mv ` to be followed by at least one
non-backtick, non-space character (i.e. a path or flag). This excludes
the backtick-wrapped prose reference `` `mv` `` that appears in the
OP-1 replacement text ("was originally written to `mv` the source
plugin directory aside") without losing the ability to detect a real
shell `mv <path>` invocation. Comment block above the grep updated
with rationale.

### Fix 3 — S2-2 (README.md line 85)

Changed OP-3 description from
"Removes the 12 `Bash(mv ...scen016-hidden...)` entries..."
to
"Removes every `Bash(mv ...scen016-hidden...)` entry... (count is
computed at runtime — currently 11 entries)".

Only that one line in the README had a literal "12" next to
"scen016-hidden". The other `12` references in the README
(line 244 about `~/Code/` folders) are unrelated and left alone.

### Fix 4 — S2-4 (apply.sh line ~551)

Replaced OP-4's commit-staging command:

```
before:  git add -A
after:   git add -u scripts/ .claude-plugin/plugin.json README.md
```

Added a comment block explaining that `-u` only stages modifications
to already-tracked files (OP-4 never creates new files), and that
non-existent paths in the explicit list are silently ignored by
`git add -u`.

### Fix 5 — S4-1 (apply.sh + README.md)

**apply.sh**:
- Extended `declare -a USER_AGENTS=(...)` from 6 to 12 entries, adding
  `aegis`, `arbiter`, `debug-agent`, `e2e-tester`, `judge`, `sleuth`.
- Updated the section header comment and `hdr` call from
  "Patch 6 user-scope agents" to "Patch 12 user-scope agents".
- Kept the idempotency regex as-is:
  `\$CLAUDE_PROJECT_DIR|\.claude/cache/(agents|scribe)/`. Verified by
  grep: the 6 new agents do NOT use `.claude/cache/` at all, they only
  use `$CLAUDE_PROJECT_DIR/...`, so the `|` alternation matches them
  correctly on the `$CLAUDE_PROJECT_DIR` branch.

**README.md**:
- Updated OP-5 section heading from "Patch 6 user-scope agents" to
  "Patch 12 user-scope agents".
- Expanded the target table from 6 to 12 rows, with accurate
  original-pattern columns grabbed from the actual `.md` files. The new
  6 rows have slightly different patterns than the original 6:
  - `aegis`, `debug-agent`, `judge`, `sleuth` use
    `$CLAUDE_PROJECT_DIR/reports_dev/<name>/`
  - `arbiter` uses `$CLAUDE_PROJECT_DIR/arbiter/` (no `reports_dev/`
    prefix — worth noting but the rewrite still works because step 3
    replaces `$CLAUDE_PROJECT_DIR` → `<project_root>` unconditionally)
  - `e2e-tester` uses `$CLAUDE_PROJECT_DIR/reports_dev/atlas/` (note:
    the output dir is `atlas`, not `e2e-tester` — a quirk of the file,
    not a bug)

### Fix 6 — S2-3 (apply.sh OP-5 Python heredoc)

Added an inline NOTE comment block directly before `codebase_old_re` in
the OP-5 Python heredoc explaining that some agent `.md` files (e.g.
`pathfinder.md`) don't have a `## Codebase` block, so the substitution
is an intentional silent no-op for those files. Files end up with
correct paths but without the inline contract documentation, and the
verification pass only checks that no `$CLAUDE_PROJECT_DIR` refs
remain, so this is consistent.

No code behavior change — documentation-only fix, as the brief requested.

## Verification Output

### 1. `bash -n apply.sh`
```
SYNTAX OK
```

### 2. `bash apply.sh --dry-run` (exit code)
```
EXIT=0

==== Summary ====
[INFO] dry-run complete. Re-run with --apply to actually execute.
```

Full dry-run output confirms all 8 ops are still present and OP-5 now
lists all 12 agents:

```
==== OP-5: Patch 12 user-scope agents in ~/.claude/agents/ ====
[DRY] would patch ~/.claude/agents/profiler.md
[DRY] would patch ~/.claude/agents/phoenix.md
[DRY] would patch ~/.claude/agents/surveyor.md
[DRY] would patch ~/.claude/agents/scout.md
[DRY] would patch ~/.claude/agents/scribe.md
[DRY] would patch ~/.claude/agents/pathfinder.md
[DRY] would patch ~/.claude/agents/aegis.md
[DRY] would patch ~/.claude/agents/arbiter.md
[DRY] would patch ~/.claude/agents/debug-agent.md
[DRY] would patch ~/.claude/agents/e2e-tester.md
[DRY] would patch ~/.claude/agents/judge.md
[DRY] would patch ~/.claude/agents/sleuth.md
```

### 3. Grep for `smart_exec.py` in apply.sh
```
480:SKIP_BASENAMES = {"smart_exec.py", "docker_argv.py", "run_in_docker.py"}
```

### 4. Grep for `pat3` in apply.sh
```
496:# NOTE: pat3 (bare `cwd = os.getcwd()` assignment) was removed because it
```
Only the removal-rationale comment remains. No executable `pat3` code.

### 5. Grep for `git add -A` in apply.sh
```
561:    # Use `git add -u <paths>` instead of `git add -A` to comply with the
562:    # project-wide "never git add -A" rule. `-u` only stages modifications
```
Only documentation references. No executable `git add -A`.

### 6. Grep for `12.*scen016-hidden|scen016-hidden.*12` in README.md
```
(no matches)
```

### 7. Count entries in USER_AGENTS
```
12
```

### 8. All 9 Python heredoc blocks compile cleanly
Verified via `ast.parse` on each heredoc body extracted from apply.sh —
all 9 blocks (OP-1 S023 rewrite, OP-2 rule append, OP-4 specific
namespace patch, OP-4 AMCOS extra, OP-4 AMOA extra, OP-4 install_lsp,
OP-4 generic cwd-fallback, OP-4 version bump, OP-5 codebase rewrite)
report `OK`.

## Files Changed

- `~/ai-maestro/scripts_dev/fix-claude-pollution/apply.sh`
- `~/ai-maestro/scripts_dev/fix-claude-pollution/README.md`

## Files NOT Changed (per task constraints)

- `scripts_dev/fix-claude-pollution/revert.sh` — already clean, constraint
  said "do NOT modify"
- Anything outside `scripts_dev/fix-claude-pollution/`
- No `--apply` run, no git operations (scripts_dev/ is gitignored)

## Complications / Notes

- **BSD xargs with `-I{}` on empty input**: verified (via an isolated
  shell test) that `echo "" | xargs -I{} echo "ran:{}"` exits 0 and
  produces no output. This means the new two-step filter pipeline in
  OP-4's cwd-fallback pass correctly handles the "no matching files"
  case on macOS BSD xargs.
- **Idempotency regex for OP-5**: the existing regex
  `\$CLAUDE_PROJECT_DIR|\.claude/cache/(agents|scribe)/` works for the
  6 new agents because they all contain `$CLAUDE_PROJECT_DIR` (verified
  via grep). If any of them were added later without that token but
  with some new `.claude/cache/<other>/` path, the regex would need
  broadening (to `.claude/cache/[a-z-]+/`). That's NOT the case today,
  so I left the regex as-is to avoid scope creep.
- **e2e-tester.md output dir quirk**: the file uses
  `$CLAUDE_PROJECT_DIR/reports_dev/atlas/` (not `reports_dev/e2e-tester/`).
  This is how the file was originally written — the rewrite faithfully
  preserves the `atlas` dirname. Not a bug introduced by this fix.
- **arbiter.md output dir quirk**: the file uses
  `$CLAUDE_PROJECT_DIR/arbiter/` (no `reports_dev/` prefix). Again,
  preserved faithfully — step 3 just replaces the `$CLAUDE_PROJECT_DIR`
  token.
- **Dry-run shows all 8 ops still present** with correct OP-4 SSH
  targets (5 role-plugin repos) and OP-5 12-agent list.

## Items Deferred (with reason)

- **S3-1** (`xargs -0` with empty input + pipefail interaction): not in
  the brief's 6 fixes. The audit classifies this as S3 (platform) and
  the dry-run works correctly as-is. Skipped per scope.
- **S5-1** (`datetime.UTC` vs `datetime.utcnow()`): not in the brief.
  The fallback branch is dead code on Python 3.14.3 (host's version),
  harmless.
- **S5-2, S5-3** (cosmetic): not in the brief.
- **S4-2** (pre-flight `git ls-remote` check): not in the brief.
- **S2-1** (the broader pat3 false-positive class beyond `smart_exec.py`):
  effectively resolved as a side-effect of Fix 1 — removing pat3
  entirely eliminates ALL pat3 false-positives, not just the
  `smart_exec.py` one. No remaining pat3 footprint at all.

## Final State

- apply.sh: 942 lines → ~953 lines (net additions: SKIP_BASENAMES block,
  comment blocks, 6 new USER_AGENTS entries, fix-2 comment block).
  pat3 + repl3 removed (~8 lines deleted), so net delta is modest.
- README.md: OP-5 section expanded, OP-3 description corrected.
- revert.sh: unchanged.
- bash -n: PASS
- --dry-run: PASS (exit 0, all 8 ops present, 12 user agents enumerated)
- All 9 embedded Python heredocs compile cleanly
