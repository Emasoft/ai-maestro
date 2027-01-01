# Round 2 Batch Script Audit — 2026-04-12

**Reviewer:** Claude Code (Opus 4.6, code-review mode)
**Scope:** `scripts_dev/fix-claude-pollution-round-2/apply.sh`, `revert.sh`, `README.md`
**Verdict:** **FIX-FIRST** — one Severity-1 bug will break the patched rechecker-plugin at runtime, plus several Severity-2 correctness issues. None of the bugs threaten data loss (thanks to the manifest + backup discipline that was carried over from round 1), but the rechecker patch as written produces broken output that the user would not notice until the hook actually fires in a fresh project.

## Summary

- **1 Severity-1 bug**: the OP-R2-3 rewrite produces Python code that crashes with `FileNotFoundError` at runtime because `Path.mkdir(exist_ok=True)` does not create parent directories, and the new `reports_dev/rechecker/` path has an intermediate dir that may not exist.
- **3 Severity-2 correctness issues**: README.md `.rechecker/` references left unpatched; `git fetch` on re-run doesn't integrate new commits; revert doesn't undo the OP-R2-1 git commits it may have created.
- **2 Severity-3 portability issues**: BSD `find -print0` behavior on macOS interacts with the revert loop; `git commit` inside the OP-R2-1 subshell relies on `-c` not modifying global config (which is safe but brittle).
- **4 Severity-4 coverage gaps**: no verification that the OP-R2-3 Python patches actually succeeded; no check for `log-stop-failure.py`/`count-tokens.py`/`triage.py` which also live in `scripts/` but are not patched; no check that fresh clone depth is deep enough to survive idempotency; no version sanity check on `plugin.json`.
- **Minor cosmetic issues** in error messages, dead code paths, and misleading dry-run output.

## Severity 1 — Bugs that will break on --apply (fix before running)

### S1.1 — `rechecker_dir.mkdir(exist_ok=True)` missing `parents=True`  — OP-R2-3, finalize-session.py

**apply.sh line 472-475** rewrites:

```python
rechecker_dir = Path(".rechecker")
```

to:

```python
rechecker_dir = Path(os.environ["CLAUDE_PROJECT_DIR"]) / "reports_dev" / "rechecker"
```

But **line 42 of the real upstream file** contains `rechecker_dir.mkdir(exist_ok=True)` (no `parents=True`). The original worked because `Path(".rechecker")` is a single-level path whose parent (`.`) always exists. The new path has `reports_dev/` as an intermediate component. If the project does not already have `reports_dev/`, the patched code will crash on first invocation with:

```
FileNotFoundError: [Errno 2] No such file or directory:
  '/…/<project>/reports_dev/rechecker'
```

**Verified empirically** by running the new path through Python in a throwaway temp dir — confirmed `FileNotFoundError`. The bug affects every rechecker hook invocation in a project that does not pre-create `reports_dev/`. Since `reports_dev/` is in .gitignore in most projects and the rechecker hook is one of the first things to write there after a fresh clone, this will break in practice.

**Same bug in log-subagent-tokens.py**, apply.sh lines 524-530:

The regex rewrites `log_dir = Path(project_dir) / ".rechecker"` to `log_dir = Path(project_dir) / "reports_dev" / "rechecker"`. Line 83 of the real file is `log_dir.mkdir(exist_ok=True)`. Same failure mode. **Also verified empirically.**

**Fix**: the Python rewriter must additionally rewrite the adjacent `mkdir(exist_ok=True)` call to `mkdir(parents=True, exist_ok=True)`, OR wrap the new path construction in a helper that mkdirs parents. The simplest correct fix is a post-rewrite string replace:

```python
text = text.replace(
    'rechecker_dir.mkdir(exist_ok=True)',
    'rechecker_dir.mkdir(parents=True, exist_ok=True)',
)
text = text.replace(
    'log_dir.mkdir(exist_ok=True)',
    'log_dir.mkdir(parents=True, exist_ok=True)',
)
```

**This is the only bug in round 2 that produces broken output at runtime. Everything else is either a coverage gap or a cosmetic concern.** Fix this before running `--apply`.

## Severity 2 — Bugs that won't break but will produce wrong output

### S2.1 — README.md `.rechecker/` references not patched in OP-R2-3

The upstream rechecker README.md has **3 `.rechecker/` references**:

```
README.md:140: Each recheck run gets a unique UUID. A session record is appended to `.rechecker/history.jsonl`:
README.md:146: Reports are stored in `.rechecker/reports/<uuid>/` (gitignored).
README.md:187: | **Cleanup** | Reports moved to `.rechecker/` (gitignored); temp files removed |
```

The task spec in the orchestrator prompt says "`git add -u scripts/ .claude-plugin/plugin.json README.md`" — i.e. README.md should have been in the commit. But:

- The apply.sh `git add -u` list (apply.sh line 590-593) does **not** include `README.md`.
- No Python rewriter touches `README.md`.
- Verification does not check README.md content.

Net effect: the rechecker fix commit will land with stale documentation that still references `.rechecker/`, and users reading the README will be confused about where hook state actually lives.

**Fix**: add a third Python rewriter that does `text.replace('.rechecker/', 'reports_dev/rechecker/')` in README.md, and add `README.md` to the `git add -u` list.

### S2.2 — OP-R2-3 patches only 2 of 3 relevant Python scripts

Beyond `finalize-session.py` and `log-subagent-tokens.py`, the rechecker plugin has **`scripts/log-stop-failure.py`** which is also registered as a `StopFailure` hook in plugin.json. The audit didn't grep it in detail, but the naming strongly suggests it writes to `.rechecker/` as well. A grep of the whole plugin for `.rechecker` only finds string-literal references in `finalize-session.py:41` and `log-subagent-tokens.py:6, 77, 82` — so `log-stop-failure.py` might already be clean OR it might use a different variable naming that the grep missed.

Similarly, `count-tokens.py` and `triage.py` exist in `scripts/` and may have their own path handling.

**Fix options**:
1. Run `grep -rn '\.rechecker' scripts/` in the clone and verify all references are in files we already patch.
2. Extend the rewriter to scan every `scripts/*.py` file for `.rechecker` references, not just the two hardcoded ones.

This is S2 and not S1 because my spot-check suggests `log-stop-failure.py` doesn't use `.rechecker` directly — but the script doesn't verify this and will quietly ship an incomplete fix.

### S2.3 — OP-R2-3 `git fetch` on re-run is a no-op

apply.sh line 432-433:

```bash
if [[ -d "${clone_path}/.git" ]]; then
  info "OP-R2-3: ${RECHECKER_REPO} already cloned, pulling latest"
  ( cd "${clone_path}" && git fetch --depth 50 origin >/dev/null 2>&1 || warn "fetch failed" )
```

The info log says "pulling latest" but the code only `fetch`es — it never fast-forwards HEAD. If the user re-runs apply.sh a week later after upstream has published a new version with the rechecker fix already merged, the working tree is still stuck at the old commit, the script re-applies the regex replacements, bumps the version from whatever-the-clone-had, and commits. The commit will appear to succeed but will be based on stale code.

**Fix**: after `git fetch`, do `git checkout main && git pull --ff-only` OR `git reset --hard origin/main`. Also, the script needs to know the default branch name — `git symbolic-ref refs/remotes/origin/HEAD` returns `refs/remotes/origin/<branch>`.

### S2.4 — revert.sh does not undo the OP-R2-1 chat_history commits

apply.sh lines 246-270 create a `chore:` commit inside each sibling project's git repo **if** the project tracks chat_history files. revert.sh lines 91-110 only move the archive directory back; it does **not** `git reset` or `git revert` the commit.

In practice on this host, none of the 12 projects actually track `chat_history/` (`git ls-files -- .claude/chat_history` returns 0 for SKILL_FACTORY and rechecker-plugin — the only two that are git repos), so no commits will be created and revert.sh has nothing to undo. But the code path is dormant, not correct. If the script ran on another host where any of the 12 projects did track chat_history, revert would leave a phantom commit referencing files that are back in the original location.

**Fix**: record the pre-commit HEAD ref for each project in the manifest, and have revert do `git reset --soft <old-head>` inside the project on revert. Or, much simpler, refuse to commit deletions in OP-R2-1 and just leave them staged for the user to review.

## Severity 3 — Platform / portability issues

### S3.1 — `find -print0` + bash loop in revert is fine but relies on GNU/BSD parity

revert.sh lines 98-100:

```bash
while IFS= read -r -d '' entry; do
  mv "${entry}" "${target}/"
done < <(find "${backup_path}" -mindepth 1 -maxdepth 1 -print0)
```

On macOS BSD `find`, `-print0` is supported but `-mindepth`/`-maxdepth` are also BSD extensions. macOS ships a BSD find that supports both. The script never calls GNU-specific flags like `-printf`. Good — portable. No action.

### S3.2 — `git commit -c user.name=... -c user.email=...` is used only in OP-R2-1, not OP-R2-3

OP-R2-1 uses `git -c user.name=X -c user.email=Y commit …` which does NOT mutate the project's local `.git/config`. OP-R2-3 uses `git config user.name X; git config user.email Y` which **does** mutate the clone's local `.git/config`. Both are safe (the clone is under our control and the project's global config is untouched), but the inconsistency is easy to miss.

Not a bug — just noting the asymmetry. No action required unless the user wants uniformity.

### S3.3 — `python3 - "$op" … <<'PYEOF' >> "${MANIFEST}"` inside `record()` is fork-happy

`record()` shells out to Python for every manifest row. For a full apply run with 12 chat_history projects + 2 rechecker script files + 1 skill patch + 1 plugin.json bump, that's ~17 Python forks just for manifest writes. Correct but slow on cold runs. Not a bug.

## Severity 4 — Missing coverage

### S4.1 — No verification that OP-R2-3 Python rewriters actually mutated files

The Python heredocs for OP-R2-3 (apply.sh 461-489, 497-545) do `if text != original: p.write_text(...)`. If `text == original` (regex didn't match, file was already clean, etc.), the script just prints `"no changes to foo.py"` and moves on. Then `git diff --cached --quiet` passes and no commit is made.

But the outer shell wraps this in no error propagation — the Python exit code is 0 whether anything was rewritten or not. If the upstream refactored `rechecker_dir = Path(".rechecker")` into a helper function or renamed the variable, the regex wouldn't match, no patches apply, no commit, but **manifest records the op as `applied`** on apply.sh line 607. Verification then checks that the commit message contains `reports_dev/rechecker/` (line 675) — this fails because no commit was made. But the script reports it as a "FAIL-VERIFY", not as a "FAIL-PATCH", which is misleading.

**Fix**: have the Python rewriters exit non-zero if they find zero matches for all patterns (like the OP-R2-2 rewriter does for its step-5 block). Then the apply.sh wrapping layer catches this via `set -e` and aborts before bothering with a commit.

### S4.2 — No deep clone — `--depth 50` may be too shallow

apply.sh lines 436-438 use `git clone --depth 50`. If upstream has had >50 commits since the rechecker-plugin was last snapshotted into the emasoft-plugins marketplace, the clone won't contain the history needed for `git fetch` to integrate upstream updates without `--unshallow`. Also, if the idempotency check (`git log -1 --format=%s`) runs AFTER the user committed something on top of our fix commit (e.g. added their own changelog entry), the check would miss our fix and the script would re-apply the regex replacements on top of an already-patched file — safe but wasteful. Not a bug, but a robustness gap.

### S4.3 — No check that `plugin.json` version bump produced a valid semver

apply.sh line 573-580:

```python
try:
    parts[2] = str(int(parts[2]) + 1)
except ValueError:
    parts[2] = "1"
```

If the version is non-numeric (e.g. `3.2.17-rc1`), the `int(parts[2])` raises `ValueError` and the code sets `parts[2] = "1"`, silently discarding the `-rc1` suffix and producing `3.2.1`. This is very unlikely in practice (rechecker-plugin uses plain semver `3.2.17`) but the fallback is wrong — it should error out or preserve the suffix.

Also: `parts[:3]` slices to 3 elements, so a 4-element version like `1.2.3.4` would silently become `1.2.4`. Again unlikely, but wrong.

### S4.4 — No backup of the rechecker clone before OP-R2-3 mutation

OP-R2-2 backs up `SKILL.md` via `backup_file` (apply.sh line 317) before rewriting. OP-R2-3 does NOT back up the rechecker plugin files before the Python rewriters run — the "undo" strategy is `git reset --soft HEAD~1 && git checkout -- .` inside the clone. That works as long as the clone's git state is clean at apply time. If the user had uncommitted changes in the clone before re-running (unlikely but possible), the revert would nuke them.

Also: if one of the Python rewriters crashes halfway through writing a file (partial write + interrupt), the clone is in a half-patched state and the git checkout restoration only works from committed state. Use of `p.write_text` is atomic on POSIX, so this is theoretical.

Not S1 because the git reset approach works in the common case, but worth noting as a coverage gap.

## Severity 5 — Cosmetic

- **apply.sh line 219**: `err "OP-R2-1: aborting ${project}"` — the word "aborting" is misleading; the code `continue`s, so only this project is skipped, not the whole script.
- **apply.sh line 432**: `info "pulling latest"` but the code only fetches. Rename the log message or actually pull.
- **apply.sh line 305**: `warn "already fixed?"` — should be `ok`, not `warn`, since this is the expected idempotent path.
- **apply.sh line 254**: `"${tracked_deletions}" -gt 0` — unquoted arithmetic context works but `(( tracked_deletions > 0 ))` is idiomatic.
- **apply.sh line 452**: the OP-R2-3 idempotency check grep is for `"reports_dev/rechecker/"` in the commit subject. If upstream ever writes its own commit mentioning this path (e.g. "fix(test): assertion mentioned reports_dev/rechecker/"), the script would false-positive. Cosmetic but worth a comment.
- **revert.sh lines 83-88**: the skip patterns include `script-clean` and `script-missing` but the comment says "informational". The `needs-manual-patch` pattern is also skipped — that's a real issue (the user was told the generate-reasoning.sh script needed a manual patch) but revert can't do anything about it.
- **README.md Verification table**: says `grep '.rechecker"/'` (lines 216) — the regex has a literal `"/` which doesn't match the actual check in verify_all (which uses `\.rechecker["/]`). Minor doc drift.

## Cross-check against the policy list in the task prompt

| Policy | Status |
|---|---|
| 1. Hooks use `$CLAUDE_PROJECT_DIR` fail-fast via `os.environ[...]` | ✓ Correctly implemented in both rewriters (apply.sh 473, 509, 518) |
| 2. Skills use `<project_root>` placeholder, not env var | ✓ OP-R2-2 rewrite text uses `<project_root>` exclusively (apply.sh 334-339) |
| 3. No `rm -rf` | ✓ No `rm -rf` anywhere; only `mv` |
| 4. No `git add -A` | ✓ All adds are explicit path lists (apply.sh 256, 590) |
| 5. No `git push` | ✓ No push anywhere |
| 6. `set -euo pipefail` + idempotent + manifest + dry-run default | ✓ All four present |
| 7. Backup first | Partial — OP-R2-2 backs up SKILL.md, OP-R2-3 relies on git reset instead (S4.4) |

## Overall verdict

**FIX-FIRST**

The script is well-structured, respects all seven policy rules at the shell level, and the manifest + revert infrastructure is sound. The critical bug (S1.1) is a 2-line fix in the Python heredocs. Once S1.1 is fixed, I'd upgrade to **SAFE-TO-RUN** provided the user accepts the S2.1-S2.4 tradeoffs (stale README, possibly incomplete script coverage, no auto-fast-forward, commit-rollback gap on a code path that is dormant on this host).

### Minimum fixes before `--apply`
1. Add `mkdir(parents=True, exist_ok=True)` rewrite for both rechecker scripts (S1.1)
2. Patch README.md `.rechecker/` references + add to git add list (S2.1)
3. Have the Python rewriters exit non-zero on zero-match to surface silent failures (S4.1)

### Recommended but not blocking
4. After `git fetch`, `git pull --ff-only` so idempotent re-runs integrate upstream updates (S2.3)
5. Verify `log-stop-failure.py` doesn't need patching too (S2.2)
6. Stricter semver bump logic (S4.3)
