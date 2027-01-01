# Agent Batch Authoring Report — 2026-04-12

## Task

Author a batch cleanup script for the .claude/ pollution and Rule 6
violations documented in `docs_dev/2026-04-12-audit-claude-folder-and-rule6.md`.

Deliverables:
- `scripts_dev/fix-claude-pollution/apply.sh`
- `scripts_dev/fix-claude-pollution/revert.sh`
- `scripts_dev/fix-claude-pollution/README.md`
- `scripts_dev/fix-claude-pollution/role-plugin-clones/` (created by apply.sh)

## Investigation

Read the audit report top to bottom. Key findings used to shape the script:

1. **OP-1 target**: SCEN-016 line 227 (step S023). The literal instruction
   is `move it aside with \`mv\`` — backtick-quoted. My original OP-1
   verification regex `(^| |\`)mv ` required a trailing space and missed
   the backtick-quoted form. Fixed to `(^| |\`)mv( |\`)`.
2. **OP-2 target**: `~/.claude/skills/run-scenario-test/SKILL.md`.
   Verified the Hard rules section contains numbered rules 1–9; rule 9 is
   "NEVER use TaskOutput...". I use a regex anchored at `^9.` to locate it
   and insert the new rule 10 right after rule 9's paragraph ends.
3. **OP-3 target**: `.claude/settings.local.json`. Counted 11 entries
   containing `scen016-hidden` (one of them is technically from a
   `Read(/~/.claude/plugins/cache/...)` entry, which is NOT a
   scen016-hidden entry). jq filter `map(select(test("scen016-hidden") | not))`
   correctly removes only the 11 offenders.
4. **OP-4 repos**: 5 role-plugin repos on Emasoft org. I detected the
   per-plugin namespace from the audit report table (amama, amcos, amoa,
   amaa, amia). Additional patterns handled per-plugin:
   - `amcos`: `chief-of-staff-state.local.md` path → `reports_dev/chief-of-staff/state.md`
   - `amoa`: `.claude/orchestrator` directory → `reports_dev/orchestrator`
   - `amaa`+`amoa`: `install_lsp.py` LSP state → `reports_dev/<ns>/lsp-state.json`
5. **OP-5 targets**: 6 user-scope `.md` agents, all present on disk. Pattern
   is a simple `.claude/cache/agents/` → `reports_dev/` rewrite. Scribe has
   a different pattern (`.claude/cache/scribe/` → `reports_dev/scribe/`).
6. **OP-6 target**: ai-maestro/.claude/chat_history exists with 364 entries
   (362 regular files — 2 entries are `.` and `..`). Source dir size
   confirmed against audit (~419 MB).
7. **OP-7 target**: ai-maestro/.claude/cache/agents/kraken with 7 files.
8. **OP-8 targets**: both `temp_git_1775738032298_eh9cnm` and
   `temp_github_1775928887949_plwbr5` present in `~/.claude/plugins/cache/`.

## Design decisions

### Dry-run default
Per task brief: default is dry-run, require `--apply` to mutate. Verified by
running `./apply.sh` with no flags and confirming zero mutations.

### No rm -rf
Every "delete" is implemented as `mv` into the backup tree. OP-7 needed
special handling: after moving all files out of
`.claude/cache/agents/kraken/`, the now-empty directory is quarantined
inside `backup-<timestamp>/quarantined-emptydirs/kraken`. This keeps
Rule 0 trivially satisfied — every file remains recoverable.

### Idempotency detection
Each op checks for its own already-applied state:
- OP-1: `grep "R18.4 Abort-before-uninstall — DEFERRED"`
- OP-2: `grep "AUTHOR-RULE-6"`
- OP-3: `jq '... | select(test("scen016-hidden")) | length'` → 0
- OP-4: `git log -1 --format=%s | grep "reports_dev/<ns>/"`
- OP-5: `grep '\.claude/cache/(agents|scribe)/'` → 0 hits
- OP-6/7/8: check if source still exists; skip if absent

This way running `./apply.sh --apply` twice is safe — the second run
records each op as `skipped-idempotent` in the manifest.

### Verification skipped in dry-run
Initial draft ran verification unconditionally after all ops — this
produced false-positive failures in dry-run (of course the files weren't
changed). Updated `verify_all()` to skip and return 0 immediately when
`MODE=dryrun`. Apply-mode still runs full verification.

### Python for complex edits
Used heredoc Python for:
- OP-1 multi-line block replacement (scenario S023)
- OP-2 rule-9 locator (numbered-list awareness)
- OP-4 file patching (needs to handle multiple Python path patterns per file)
- Manifest writing (JSON format with timezone-aware timestamp)

Avoided sed/awk for these because the patterns span multiple lines
or involve JSON.

### Python 3.12 deprecation
`datetime.utcnow()` is deprecated in 3.12+. The manifest writer uses
`datetime.now(datetime.UTC)` with a fallback for older Pythons.

### OP-4 clone strategy
Default `[REDACTED EMAIL]:Emasoft/...` (SSH). Falls back to HTTPS if SSH
fails. Records `failed-clone` in manifest and continues with other repos if
both fail — this lets OP-5/6/7/8 still apply even if network is down.

`--skip-clone` flag is provided for testing the other ops without
repeatedly cloning.

## Testing performed

1. **Syntax check**: `bash -n apply.sh && bash -n revert.sh` → OK
2. **Dry-run without clone**: `./apply.sh --dry-run --skip-clone` → reports
   all 7 ops correctly, exits 0
3. **Dry-run with clone**: `./apply.sh --dry-run` → reports all 8 ops,
   exits 0
4. **OP-1 regex validation**: Python-side regex isolated and tested against
   live SCEN-016 file → correctly locates 1 S023 block
5. **OP-2 regex validation**: Python-side regex isolated and tested against
   live SKILL.md → correctly locates rule 9 and the insertion point
6. **OP-3 jq filter validation**: run `jq` against live settings.local.json
   → correctly filters out 11 scen016-hidden entries, preserves 13 others
7. **Manifest format**: verified JSON schema and the timezone-aware
   timestamp fallback

**NOT performed (per task brief):**
- Actual `--apply` run (user does this after review)
- Git clone of role-plugin repos
- `publish.py` run on any clone
- Pushing any commits to GitHub

## Known gaps / limitations

1. **Role-plugin version bump is naïve** — just increments the patch digit
   of `plugin.json`. Doesn't touch `CHANGELOG.md`, README version badges,
   or `pyproject.toml`. User will need to run `publish.py` in each clone
   which handles these properly.
2. **Cross-project `.claude/chat_history/` pollution not cleaned** — only
   the ai-maestro project is handled. The 12 other `~/Code/` folders listed
   in the audit (lines 100-113) are untouched. Per task brief this is out
   of scope.
3. **`commit` user-scope skill not patched** — P2 item deferred.
4. **Rechecker `.rechecker/` paths not patched** — P2 item deferred.
5. **`emasoft-chat-history` plugin itself not patched** — user handles this
   one separately per task brief.
6. **Description update to role-plugins not done** — only plugin.json
   version bumped, not descriptions. User can add this in commit review.
7. **xargs -0 fallback**: macOS xargs with empty input exits 0 cleanly
   (tested), so no `--no-run-if-empty` needed.

## File locations

- `scripts_dev/fix-claude-pollution/apply.sh` (29.9 KB, executable)
- `scripts_dev/fix-claude-pollution/revert.sh` (4.9 KB, executable)
- `scripts_dev/fix-claude-pollution/README.md` (10.2 KB)
- `scripts_dev/fix-claude-pollution/role-plugin-clones/` (created on
  `--apply`, not pre-existing)

## Next steps for the user

1. Review `apply.sh` (read the 8 operations section + verify the OP-4
   file-patching python blocks match expectations).
2. Run `./apply.sh --dry-run --skip-clone` to confirm nothing unexpected.
3. Run `./apply.sh --apply` when ready. This will:
   - Create `backup-<timestamp>/` and `manifest-<timestamp>.jsonl`
   - Apply all 8 ops
   - Run verification
   - Print the timestamp needed for revert
4. Spot-check the role-plugin clones in `role-plugin-clones/` — run
   `git log -1` and `git diff HEAD~1` in each to review.
5. Push / publish each role-plugin via `publish.py` separately.
6. When confident, clean up the backup tree (the backups are scratch once
   everything is verified).

Revert command if anything goes wrong:
```
./revert.sh <timestamp>
```
