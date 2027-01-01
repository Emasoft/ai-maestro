# Batch Script Audit — 2026-04-12

Audit target: `~/ai-maestro/scripts_dev/fix-claude-pollution/`
- `apply.sh` (942 lines)
- `revert.sh` (165 lines)
- `README.md` (254 lines)

Source of truth for behavior: `docs_dev/2026-04-12-audit-claude-folder-and-rule6.md`.

Audit method: read every line top-to-bottom, trace regex behavior against real
target files found on disk, test regexes in isolated Python, cross-reference
apply.sh `record` calls with revert.sh handlers, verify manifest round-trip.

---

## Summary

- **S1 (breaks on --apply): 2 bugs** — one will rewrite a Docker-mount kwarg to
  an env-var read and corrupt `smart_exec.py` in every cloned role-plugin;
  the other causes the post-apply OP-1 verification to falsely fail and the
  whole script to exit 1 right after a successful rewrite.
- **S2 (wrong output but not crashing): 4 bugs** — including an over-broad
  pat3 that rewrites function-parameter defaults, an inconsistent
  README/script count (11 vs 12 entries), and OP-5 coverage that won't
  rewrite the `## Codebase` block on `pathfinder.md`.
- **S3 (platform / portability): 1 issue** — `git add -A` inside OP-4 violates
  the "never git add -A" project rule and may stage stray `__pycache__` or
  `.DS_Store` files in the cloned role-plugin repos.
- **S4 (missing coverage): 2 items** — 6 other user-scope agents under
  `~/.claude/agents/` have the same `$CLAUDE_PROJECT_DIR = /path/to/project`
  pattern but are not in `USER_AGENTS[]`; no pre-flight check aborts the
  run if `git` identity isn't configured globally on the host.
- **S5 (cosmetic): 3 items** — incidental.

**Overall verdict: FIX-FIRST.** Two S1 bugs (broken Docker mounts in
`smart_exec.py` + spurious verification failure on OP-1) will both be hit on
the very first `--apply` run. Neither is subtle; both are mechanical regex
false-positives. Also fix S2 items before running in the ai-maestro
working tree.

---

## Severity 1 — Bugs that will break on --apply (fix before running)

### S1-1: `pat3` rewrites Docker-mount `cwd = os.getcwd()` in `smart_exec.py` → breaks every cloned role-plugin

**File:** `apply.sh:504-510` (OP-4, pat3 definition + substitution loop at
`apply.sh:469-523`).

**Problem:** `pat3` is:
```python
pat3 = re.compile(
    r'((?:\b(?:cwd|project_root|project_dir|root_dir|base_dir))\s*=\s*)os\.getcwd\(\)'
)
```
and the driver is:
```bash
find "${clone_path}" -type f -name "*.py" -print0 \
  | xargs -0 grep -l -E "os\.getcwd|Path\.cwd"
```
i.e. **every** `.py` file that merely mentions `os.getcwd` is handed to the
rewriter, not just hook files. That includes generic subprocess wrappers
like `scripts/smart_exec.py`, which exists in all 5 target role-plugins:

```python
# ai-maestro-assistant-manager-agent/2.7.0/scripts/smart_exec.py:309-327
def docker_argv(image: str, prefix: list[str], tool_args: list[str]) -> list[str]:
    """Build argv for running a tool inside a Docker container (read-only mount)."""
    cwd = os.getcwd()               # <-- pat3 matches this
    return (
        [
            "docker", "run", "--rm",
            "-v", f"{cwd}:/w:ro",   # <-- bind-mount
            "-w", "/w",
            ...
```

After pat3 substitutes `cwd = os.environ["CLAUDE_PROJECT_DIR"]`, the Docker
bind-mount no longer mounts "wherever the user invoked smart_exec from" — it
mounts the project root of the session that spawned the hook. That is
**semantically different** in two ways:

1. `smart_exec.py` is a general-purpose subprocess wrapper; it is also
   invoked outside Claude Code hooks (direct CLI, tests, CI). Without
   `CLAUDE_PROJECT_DIR` set, the Python line raises `KeyError: 'CLAUDE_PROJECT_DIR'`
   and `smart_exec.py` dies instead of doing its job.
2. Even when called from a hook, the intent is "mount the current working
   directory" so the containerised tool can see the source tree the user is
   actively working on — not necessarily the project root. A user who cd'd
   into a sub-directory before running the tool will silently get a
   different mount point after the patch.

**Same class of hit:** `amcos_staff_status.py:32-43` — `cwd = os.getcwd()` is a
**function-parameter default** (`if cwd is None: cwd = os.getcwd()`). That
branch is *only* taken when the script is invoked WITHOUT `--cwd`. Rewriting
it to `os.environ["CLAUDE_PROJECT_DIR"]` makes the fallback fail-fast when
the env var is missing — but the `--cwd` CLI arg was specifically added for
non-hook use (dashboards, manual queries). It should remain `os.getcwd()`.

**Verified present in the user's local plugin cache:**
```
.../ai-maestro-assistant-manager-agent/2.7.0/scripts/smart_exec.py: cwd = os.getcwd()
.../ai-maestro-chief-of-staff/2.12.3/scripts/smart_exec.py: cwd = os.getcwd()
.../ai-maestro-chief-of-staff/2.12.3/scripts/amcos_staff_status.py: cwd = os.getcwd()
.../ai-maestro-orchestrator-agent/1.6.8/scripts/smart_exec.py: cwd = os.getcwd()
.../ai-maestro-architect-agent/2.4.2/scripts/smart_exec.py: cwd = os.getcwd()
.../ai-maestro-integrator-agent/1.2.7/scripts/smart_exec.py: cwd = os.getcwd()
```
i.e. **every single role-plugin will get a corrupted `smart_exec.py` commit**
if OP-4 is applied as written.

**Fix:** `pat3` must be restricted to files where the `cwd` is clearly a
hook-state directory derivation, not a generic subprocess cwd. Two workable
options:

1. Restrict the pat3 file filter to only `hooks/**` or files whose header
   contains `#!/usr/bin/env python3` AND a `hook_input` JSON read — i.e.
   files that are actually hook scripts. A simple heuristic:
   `grep -l "hook_input\|hook_data\|hookinput" "${file}"` before touching.
2. Narrow pat3 to require the matched line to also contain a
   `.claude/<ns>` or project-state-file name (e.g. `state.local.md`,
   `file_tracker`, `lsp-state.json`) — i.e. only rewrite when the cwd is
   subsequently used to build a hook-state path.

Either way, `smart_exec.py` must NOT be rewritten. Add a skip list:
```
SKIP_BY_NAME = {"smart_exec.py"}
```
and check `p.name in SKIP_BY_NAME` before running pat3.

**Blast radius if run as-is:** The broken `smart_exec.py` is committed to
every clone under `role-plugin-clones/`. `publish.py` downstream test runs
will catch it (the Docker argv tests will fail), but you'll have to burn
time diagnosing what went wrong. Worse, if the user runs `publish.py --patch`
before reading test output, a broken plugin version gets tagged and pushed.

---

### S1-2: OP-1 verification regex `grep -qE '(^| |\`)mv( |\`)'` is triggered by the OP-1 replacement text itself → script exits 1 after a successful rewrite

**Files:**
- `apply.sh:182-187` — the replacement `new_block` literal.
- `apply.sh:799` — post-apply verification regex.

**Problem:** The replacement explicitly contains the phrase
``` `mv` ``` (backtick-quoted `mv`):
```
was originally written to `mv` the source plugin directory aside.
```
The Python-side sanity check at `apply.sh:203` uses
`(?:^|[ \t\`])mv[ \t]` which requires a space or tab AFTER `mv`, so the
backtick-wrapped `mv` doesn't trip it. **But** the post-apply shell
verification at `apply.sh:799` uses a different, looser regex:
```bash
grep -qE '(^| |`)mv( |`)' "${scen016}"
```
which accepts `` ` `` on **both** sides. So the backtick-mv-backtick in
the replacement text matches, and the script prints:
```
VERIFY OP-1: residual 'mv' token in tests/scenarios/SCEN-016_r18-...
```
and increments `failures`, and exits with `1` at line 903 with the message
"Run ./revert.sh ${TIMESTAMP} to undo". The rewrite was actually perfect;
the verification is wrong.

**Fix:** Tighten the shell verification regex to match what the Python
sanity check enforces — a shell `mv` token, not a prose reference. Option A:
```bash
grep -qE '(^| )mv +[^`]' "${scen016}"
```
(require a non-backtick after `mv `). Option B — and cleaner — skip the
line that contains the word "originally written to": use `grep -vE` to
exclude the deferred-test block, or strip prose by requiring `mv` to be
followed by a path-looking token (`/`, `~`, `$`).

Simplest safe fix: change line 799 to
```bash
grep -qE '(^| )mv [^ `]' "${scen016}"
```
so backtick-wrapped `` `mv` `` inline prose doesn't trip it.

**Blast radius if run as-is:** Script exits 1 on the first run AFTER the
OP-1 replacement has been written. User runs `revert.sh`, everything goes
back. They're stuck in a loop until they edit the verification regex.

---

## Severity 2 — Bugs that won't break but will produce wrong output

### S2-1: pat1/pat2/pat3 false-positive on any non-hook `.py` that assigns a variable named `cwd` / `project_root` / `project_dir` / `root_dir` / `base_dir` from `os.getcwd()`

**File:** `apply.sh:486-510`.

**Problem:** Same root cause as S1-1 but broader — pat3 uses a variable name
match, so ANY `.py` file where someone wrote `cwd = os.getcwd()` (in a
local context, not as a hook cwd derivation) gets rewritten. The file
filter is `grep -l -E "os\.getcwd|Path\.cwd"` which excludes nothing. I
verified 1 file per plugin × 5 plugins × ~2 versions each already matches
in the user's plugin cache. After OP-4 shallow-clones the HEAD, at least
`smart_exec.py` (the generic Docker wrapper) will be present in every clone
and will be rewritten — see S1-1 for the semantic consequence.

Unlike S1-1 this entry is S2 because it's a subset of the same issue but
covers a broader set of potential false-positives beyond `smart_exec.py`
(e.g. any test file, benchmark, or CI helper that happens to use these
variable names). Review the clones after OP-4 runs.

**Fix:** Same fix as S1-1 — restrict pat3 to hook scripts only, or add an
explicit allow list of file basenames (`*_hook.py`, `*-hook.py`, `*hook*.py`).

---

### S2-2: README and script disagree on the count of `scen016-hidden` allow entries

**Files:**
- README: `OP-3` says "Removes the 12 `Bash(mv ...scen016-hidden...)` entries".
- Task context: "strip 12 `Bash(mv...)` entries".
- Actual count in `.claude/settings.local.json` today: **11**, not 12.

**Problem:**
```bash
jq -r '[.permissions.allow[] | select(test("scen016-hidden"))] | length' \
  ~/ai-maestro/.claude/settings.local.json
# → 11
```

The script itself computes the count at runtime via `jq` so the *execution*
is fine — it removes however many entries exist — but the docs are
off-by-one. A user who reads the README first and then sees `"OP-3: 11
scen016-hidden entries to remove"` in the script output may mistakenly
conclude one entry was missed.

**Fix:** README line about OP-3 should say "the `Bash(mv ...scen016-hidden...)` entries" without a literal count, OR update to 11. Same for any comment
in `apply.sh` that says "12".

---

### S2-3: OP-5 `codebase_old_re` doesn't match `pathfinder.md` because it has no `## Codebase` section

**File:** `apply.sh:632-644` + `pathfinder.md`.

**Problem:** The regex `codebase_old_re` expects:
```
## Codebase
<project_root> = /path/to/project
```
All 5 other target files (`scribe`, `scout`, `surveyor`, `profiler`,
`phoenix`) have that block. `pathfinder.md` does not — it only has one
isolated `$CLAUDE_PROJECT_DIR` reference on line 50 (inside a code block).

Consequence: OP-5 will still run steps 1-3 on `pathfinder.md` (replacing
`.claude/cache/agents/` → `reports_dev/` and `$CLAUDE_PROJECT_DIR` →
`<project_root>`), then step 4's regex finds no match and the
`## Codebase` rewrite is silently skipped for pathfinder. The verification
still passes because pathfinder has no residual `.claude/cache/` or
`$CLAUDE_PROJECT_DIR` refs.

**Functional impact:** pathfinder.md won't get the inline
"orchestrator MUST pass project root as parameter" documentation that the
other 5 files get. The file is still technically correct (it has
`<project_root>` placeholders) but lacks the new contract explanation.

**Fix:** Either add pathfinder.md-specific handling to insert a new section,
OR remove pathfinder from `USER_AGENTS[]` and document that pathfinder
already works via ad-hoc `/tmp/pathfinder-<repo_name>` scratch paths and
doesn't need the rewrite at all. Looking at its content, option 2 is the
correct call — pathfinder clones *external* repos into `/tmp`, not into the
project tree, and its single `$CLAUDE_PROJECT_DIR` use is a legacy
scratchpad path that should be deleted, not rewritten.

---

### S2-4: OP-4's git commit uses `git add -A` — violates the "never git add -A" user rule AND risks staging `__pycache__` / `.DS_Store`

**File:** `apply.sh:551`.

**Problem:** Line 551: `git add -A`. The project's `~/.claude/rules/never-git-add-all.md` is explicit that this command can accidentally stage sensitive data and untracked files. In OP-4's context, the clone is shallow and freshly minted, so the only pre-existing files are whatever was in the repo on GitHub — but after OP-4's Python rewriter runs, Python may leave `__pycache__/` or `.pyc` droppings if any of the `<<PYEOF` heredocs import a compiled module (they don't, but the risk is there), and macOS may drop `.DS_Store` if the directory is ever opened in Finder during a long run.

More importantly: the rule is a **hard rule** for the whole project.
Role-plugin clones are still files the user may inspect, and committing
`.DS_Store` into the role-plugin repo would be embarrassing.

**Fix:** Replace `git add -A` with a specific list of paths, computed from
the `pat*` replacement loops:
```bash
git add scripts/ .claude-plugin/plugin.json
```
OR use `git add -u` (which only stages tracked files that were modified;
does NOT stage untracked files like `.DS_Store`).

---

## Severity 3 — Platform / portability issues

### S3-1: `xargs -0` on macOS runs the child even with empty input (no GNU `-r`)

**File:** `apply.sh:401, 419, 438, 456, 523`.

**Problem:** macOS BSD `xargs` has no `-r` / `--no-run-if-empty`. When
`find` returns zero results, the pipeline becomes:
```
(nothing) | xargs -0 grep -l "pattern" | tr '\n' '\0'
```
BSD xargs runs `grep -l "pattern"` with no file args, which makes `grep`
read from stdin. stdin in this context is the (already-drained) pipe, so
grep exits 1 (no match). With `set -o pipefail`, the pipeline returns
non-zero.

**Impact:** This is swallowed because the pipeline is inside `< <(...)`
process substitution, whose exit code does NOT propagate to `set -e`. So it
silently "works" — the while loop gets zero items and moves on. But if
anything downstream of `done < <(...)` checks `$?`, it would see 0 because
the last command was `done`, not the process substitution.

Severity is low because the current code doesn't check `$?` after the
`while` loops. But if someone later adds error handling, this becomes a
footgun.

**Fix:** Add `|| true` at the end of the pipeline, or use an explicit
intermediate variable. Or, simpler, use Python to walk the tree (since the
script already uses Python heavily). The `xargs + grep -l` combo adds no
real value over a Python `pathlib.Path.rglob('*.py')` loop that reads each
file once.

---

## Severity 4 — Missing coverage

### S4-1: 6 other user-scope agents have the same `$CLAUDE_PROJECT_DIR = /path/to/project` pattern but are not in `USER_AGENTS[]`

**File:** `apply.sh:570-577`.

**Observed on disk:**
```
~/.claude/agents/aegis.md      : has '## Codebase' + '$CLAUDE_PROJECT_DIR = /path/to/project'
~/.claude/agents/arbiter.md    : same
~/.claude/agents/debug-agent.md: same
~/.claude/agents/e2e-tester.md : same
~/.claude/agents/judge.md      : same
~/.claude/agents/sleuth.md     : same
```

All 6 have the exact same `## Codebase\n$CLAUDE_PROJECT_DIR = /path/to/project`
block as the 6 files the script DOES patch. If the project policy is
"skills and agents don't get env vars — orchestrator passes project root
as a parameter", then it should apply equally to all user-scope agents,
not just 6 cherry-picked ones. Leaving 6 more agents broken is
**a coverage gap** that will re-surface the next time one of those
agents runs.

**Note:** This may be deliberate — the task brief lists 6 specific files and
stops there. But the audit report should surface the discrepancy either
way. If the exclusion is deliberate, the script comment should document
why (e.g. "aegis/arbiter/debug-agent/e2e-tester/judge/sleuth are deprecated
and pending removal"). Otherwise add them to `USER_AGENTS[]`.

---

### S4-2: No pre-flight check that git user.name/user.email are configured globally or are resolvable inside the role-plugin clones

**File:** `apply.sh:359-362`.

**Problem:** OP-4 configures `user.name` and `user.email` INSIDE each clone
via `git config` (local scope). That's fine for the commit step — BUT the
script assumes `git commit` will work. If the clone has empty working tree
changes (after pat1/pat2/pat3/pat4 find nothing to replace), the `git diff
--cached --quiet` at line 552 catches it and warns. Good.

The gap: there is no **pre-flight check** that `git` is even installed with
a sane global config, no check that SSH auth works before attempting the
first clone, no verification that the five clone targets are reachable on
GitHub at all. A missing SSH key silently fails the first clone
(warn), falls back to HTTPS (which may not have a token configured), warns
again, records `failed-clone`, and continues. The user sees 5 sequential
"both SSH and HTTPS clone failed for ${repo}" messages and ends with an
empty `role-plugin-clones/` directory and 5 `failed-clone` manifest lines.

**Fix:** Add a pre-flight step `op4_preflight` that runs
`git ls-remote [REDACTED EMAIL]:Emasoft/ai-maestro-chief-of-staff.git HEAD`
(one test repo) and aborts with a clear "GitHub unreachable — fix SSH
config or use --skip-clone" message if it fails. This is better than
silently recording 5 `failed-clone` entries that the user then has to
hunt down in the manifest.

---

## Severity 5 — Cosmetic / style

### S5-1: `datetime.UTC` requires Python 3.12+; fallback is present but uses deprecated `datetime.utcnow()`

**File:** `apply.sh:108-111` (inside `record`).

```python
try:
    now = datetime.datetime.now(datetime.UTC).isoformat()
except AttributeError:
    now = datetime.datetime.utcnow().isoformat() + "Z"
```
`datetime.utcnow()` is deprecated in Python 3.12+ and will be removed. On
hosts with Python 3.8-3.11, the fallback works but throws a deprecation
warning on stderr. On Python 3.12+, the first branch succeeds. The current
user's host runs Python 3.14.3, so the fallback path is dead code but
harmless. Minor.

**Fix:** Use
```python
now = datetime.datetime.now(datetime.timezone.utc).isoformat()
```
which works on 3.2+ without deprecation.

---

### S5-2: `set -u` interacts with colour variables set inside `if [[ -t 1 ]]`

**File:** `apply.sh:27-37`.

```bash
if [[ -t 1 ]]; then
  C_RED=$'\033[31m'
  ...
else
  C_RED='' C_GREEN='' C_YELLOW='' C_BLUE='' C_CYAN='' C_BOLD='' C_RESET=''
fi
```
If stdout is NOT a TTY, the else branch sets them on one line — that's
fine, they're all set. If stdout IS a TTY, the first branch sets all of
them individually. Both branches cover all 7 variables. OK under `set -u`.

Non-issue; flagging to note it was checked.

---

### S5-3: `backup_file()` returns via `printf` but callers use `$(...)` which strips trailing newlines

**File:** `apply.sh:125-133`.

The function computes `dest`, creates it via `cp`, then `printf "%s"
"${dest}"`. Callers do `backup="$(backup_file ...)"`. `$(...)` strips
trailing newlines. `printf "%s"` emits no trailing newline. So the round-trip
is clean. Also OK.

Non-issue; flagging to note it was checked.

---

## Cross-check: revert.sh coverage

Every `record` call in apply.sh has a corresponding case handler in
revert.sh:

| apply.sh op name          | revert.sh handler line | Status |
|---------------------------|------------------------|--------|
| op1-scen016               | 93 (file-edit restore) | OK     |
| op2-skill                 | 93                     | OK     |
| op3-settings              | 93                     | OK     |
| op4-role-plugin-<repo>    | 103-113 (git reset)    | OK     |
| op5-<name>                | 114-123 (file-edit)    | OK     |
| op6-chat-history          | 124-143 (move)         | OK     |
| op7-kraken                | 124-143 (move)         | OK     |
| op8-cache-<base>          | 144-154 (move)         | OK     |

Orphan detection: none. Every op is reversible.

One subtlety for OP-7: the `source` directory is additionally quarantined
to `backup-<timestamp>/quarantined-emptydirs/kraken/`, but revert only
moves files back from `reports_dev/kraken` to `.claude/cache/agents/kraken`
— it doesn't touch the quarantined empty dir. That's correct (the moved
files recreate the directory), but the empty-dir quarantine stays in the
backup tree forever. Minor cosmetic — not a bug.

---

## Cross-check: README vs script behavior

| README claim | Script behavior | Match? |
|--------------|-----------------|--------|
| OP-1 rewrites S023 | Yes, via Python multi-line regex | Yes |
| OP-2 appends rule 10 "AUTHOR-RULE-6" | Yes, after rule 9 | Yes |
| OP-3 removes 12 entries | Removes 11 (jq count, not hard-coded) | **No** (see S2-2) |
| OP-4 clones 5 repos with SSH fallback | Yes | Yes |
| OP-4 bumps plugin.json patch version | Yes | Yes |
| OP-4 does NOT push | Yes | Yes |
| OP-5 patches 6 user-scope agents | Yes, for 5 of 6 (pathfinder won't get `## Codebase` rewrite) | Partial (see S2-3) |
| OP-6 atomic rename of chat_history | Yes | Yes |
| OP-7 moves kraken files, quarantines empty dir | Yes | Yes |
| OP-8 moves 2 stale temp_git* caches | Yes | Yes |
| Verification table | Matches code at apply.sh:781-906 | Yes |
| Revert instructions | Match revert.sh | Yes |

Biggest README gap: OP-4 is documented as "does NOT push", but the fix
commit uses `git add -A`, which the README does not warn about. Add a
note: "OP-4 uses `git add -A` inside each clone (violates the 'never git
add -A' rule). Inspect the clone diffs before running `publish.py`."

---

## Overall verdict

**FIX-FIRST.**

You should NOT run `./apply.sh --apply` until the two S1 bugs are fixed:

1. **S1-1**: pat3 will corrupt `smart_exec.py` in all 5 cloned role-plugins.
   Either add a skip list (`smart_exec.py`) or narrow pat3's file filter to
   files that are actually hook scripts.
2. **S1-2**: OP-1's post-apply verification regex will spuriously fail on
   the backtick-quoted `` `mv` `` inside the replacement text, causing the
   script to exit 1 right after a successful rewrite. Tighten the
   verification regex to require a non-backtick character after `mv`.

After those are fixed, S2-1 through S2-4 should also be addressed before
running: the over-broad pat3 will likely still produce some false positives
even with `smart_exec.py` excluded; the README count should be corrected;
pathfinder's `## Codebase` expectation should be relaxed or documented;
and `git add -A` should be replaced with an explicit path list.

S3, S4, S5 are safe to defer but S4-1 (6 more user agents with the same
pattern) should be decided explicitly — either fix them in the same pass
or document why they're excluded.

Reference: all file paths are absolute. Regex tests were run in Python
3.14.3 (the host's default). The targets (SCEN-016, SKILL.md,
settings.local.json, 6 user agents, chat_history, kraken, 2 temp_git*
dirs) were verified to exist on disk at the audit time.
