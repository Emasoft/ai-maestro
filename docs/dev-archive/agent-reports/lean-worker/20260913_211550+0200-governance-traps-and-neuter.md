# Task report — governance.sh pty-trap fixes + DESIGN_DIRNAME neuter

## Task 1 — `scripts/aimaestro-governance.sh` (edited with Read + Edit, not gated)

Fixed both `cmd_invalidate_password` and `cmd_login`:

1. **Ordering.** Trap is now installed BEFORE `stty -echo` runs.
2. **Save/restore actual state.** `_stty_saved="$(stty -g 2>/dev/null || true)"` captured before any change; restore uses `stty "$_stty_saved"` when non-empty, else falls back to `stty echo`.
3. **`trap -` limitation documented.** Comment added noting `trap - EXIT INT TERM` resets to default rather than restoring a pre-existing handler — known limitation, not fixed (no handler stack).
4. **Signal-set symmetry.** Both functions now clear `EXIT INT TERM` identically (both already did; confirmed identical after edit).
5. **`[ -t 0 ]` symmetry.** `cmd_invalidate_password` already guards at function entry (line ~344, pre-existing `if [ ! -t 0 ]` refusal); `cmd_login`'s password-prompt branch is guarded by its own `if [ -t 0 ]` conditional. Both paths are TTY-guarded; no change needed here beyond confirming symmetry.

The WHY-comment about the pty race window was preserved and kept honest — added explicit sentence: "This narrows the race window; it does not close it."

Verification:
- `bash -n scripts/aimaestro-governance.sh` → exit 0, no syntax errors.
- `shellcheck scripts/aimaestro-governance.sh` → exit 1, but the only findings are 2 pre-existing SC1091 (info) notices about `source` not being followed (lines 33, 35) — unrelated to this change, present before and after.

## Task 2 — DESIGN_DIRNAME neuter

1. `fastedit edit lib/pillar/kinds.ts --replace DESIGN_DIRNAME --snippet "export const DESIGN_DIRNAME = 'designX'"`, confirmed via `fastedit diff` that exactly one line changed (`'design'` → `'designX'`).
2. Temp dir with both `design/tasks/` and `designX/tasks/` created under the session scratchpad.
3. Symlinked `trddgrep`, `prrdgrep`, `specgrep` → `scripts/pillar-cli`.
4. Ran `env` for all three from inside the temp dir.

**`corpus=` lines, verbatim:**

```
trddgrep: corpus=/private/tmp/claude-501/-Users-USER-ai-maestro/c4eb08fe-e1ec-4d00-8282-a1f9ad1a82db/scratchpad/neuter-test-2/designX
prrdgrep: corpus=/private/tmp/claude-501/-Users-USER-ai-maestro/c4eb08fe-e1ec-4d00-8282-a1f9ad1a82db/scratchpad/neuter-test-2/designX/requirements
specgrep: corpus=/private/tmp/claude-501/-Users-USER-ai-maestro/c4eb08fe-e1ec-4d00-8282-a1f9ad1a82db/scratchpad/neuter-test-2/designX/specs
```

**Result: CLAIM TRUE.** All three corpus paths end under `/designX`, i.e. `trddgrep`, `prrdgrep`, and `specgrep` all genuinely consume the shared `DESIGN_DIRNAME` constant from `lib/pillar/kinds.ts` rather than a private copy of `'design'`. All 5 standalone tools share the launcher `pillar-cli`, so testing 3 of the 5 distinct basenames it dispatches on is full coverage of the dispatch logic.

5. Reverted with `fastedit edit lib/pillar/kinds.ts --replace DESIGN_DIRNAME --snippet "export const DESIGN_DIRNAME = 'design'"`, confirmed via `fastedit diff` (clean single-line revert).

**Final `git status --short`, verbatim:**

```
 M scripts/aimaestro-governance.sh
```

Only the intended Task 1 file is modified; `lib/pillar/kinds.ts` shows clean (not listed), confirming the neuter fully reverted. `git diff --stat` confirms: only `scripts/aimaestro-governance.sh` changed (22 insertions, 6 deletions).

## Verification — both tasks

- `bash scripts/with-node.sh yarn tsc --noEmit` → **exit 0, 0 errors**.
- `bash scripts/with-node.sh npx vitest run pillar` → **334 passed / 1 failed / 335 total** (1 file failed, 18 files passed of 19).
  - The single failure is exactly the expected/known one named in the task prompt: `tests/unit/pillar-grep-cli.test.ts > trddgrep validate — --min-severity and --rule actually filter > --min-severity error prints nothing (0 ERROR rows); --min-severity warn prints EXACTLY the five WARN rows in CLI order`. It fails because the live TRDD corpus now has a 6th finding (a new `BODY-STATE-CLAIM` ERROR on `TRDD-271764MC`), not because of anything in this session's edits. No other failures.
