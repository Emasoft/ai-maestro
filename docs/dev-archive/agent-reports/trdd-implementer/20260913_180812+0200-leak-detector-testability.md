# Leak-detector testability refactor

## Task 1 — `tests/setup/real-state-dir-untouched.ts`
- `listing()` now takes `root: string`.
- Added `watchForLeaks(root: string)` carrying the former `setup()` body, with:
  - the false `Pass AIMAESTRO_STATE_DIR in the spawn env.` remedy replaced by the real one
    (jail `HOME` in the child's spawn env — matches commits `d80cb7d7f`/`1f0b6d412`),
  - an appended triage sentence: check mtimes before blaming a test if the listed names
    don't look like a test corpus.
- `setup()` is now a thin `return watchForLeaks(REAL_STATE)` wrapper, kept zero-arg (vitest
  passes a `GlobalSetupContext` as arg 0 to `globalSetup`, documented in a comment above
  `watchForLeaks`).
- Doc comment item 1 now records the 2026-09-13 measurement (exit 1 / "Startup Error" /
  reporter still says "13 passed"); item 2 points at the message's own triage sentence.

## Task 2 — `tests/unit/real-state-dir-detector.test.ts`
4 tests against `watchForLeaks`, each using an isolated `fs.mkdtempSync` fixture, cleaned
up in `afterEach`. Covers: nested-nnew-file-in-pre-existing-dir throw, silent on no writes,
silent on removal-only, and the 20-item cap with "...and N more".

## Task 3 — verification
- tsc --noEmit: 0 errors.
- `vitest run real-state-dir-detector`: 4 passed, exit 0.
- Neuter A (delete the recursive `walk` call): predicted only test 1 fails — actual: only
  test 1 failed (`throws when a file appears NESTED...`). Reverted via `fastedit undo`,
  confirmed only the Task-1 diff remains (`git status --short` still ` M`).
- Neuter B (`slice(0, added.length)` + drop the `>20` suffix): predicted only test 4 fails
  — actual: only test 4 failed (`lists at most 20 additions...`). Reverted via
  `fastedit undo`, confirmed clean.
- `vitest run pillar-kinds`: 13 passed, exit 0 (globalSetup path unaffected).

No other files touched. Nothing committed.
