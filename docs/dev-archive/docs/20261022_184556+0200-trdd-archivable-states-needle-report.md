# trdd-archivable-states test (c): needle moved to trdd-verb-decision

Date: 2026-10-22 18:45:56 +0200. Scope: tests/unit/trdd-archivable-states.test.ts (edited) and this report only. Nothing staged, committed, stashed or checked out.

## Outcome
Test (c) now pins the lazy dynamic import of lib/trdd-verb-decision.ts in scripts/trddgrep.mjs (line 1678). All three tests pass. The neuter run turns test (c) red, and the real needle was restored.

## Verified before editing
- scripts/trddgrep.mjs line 1678: const { decideTrddVerb } = await import('../lib/trdd-verb-decision.ts')
- scripts/trddgrep.mjs line 1675: if (who.source === 'aid'). The import sits inside that branch, in the archive verb. The test orders the import after this line.
- The old needle import('../lib/trdd-authz.ts') matched no line of trddgrep.mjs. A grep of every await import( line showed no trdd-authz import, so test (c) was already red before this edit.
- The new needle matches exactly one line, which is what the test's count check expects.

## Edits (four lines, all in the test file, via fastedit edit --replace-literal)
- line 5, header comment: loads trdd-authz only inside -> loads trdd-verb-decision only inside
- line 21, test (c) name: imports trdd-authz only after -> imports trdd-verb-decision only after
- line 23, importIdx needle: trdd-authz.ts -> trdd-verb-decision.ts
- line 28, count needle: trdd-authz.ts -> trdd-verb-decision.ts
Tests (a) and (b), the aidIdx needle, the positive controls and the ordering assertion are unchanged. fastedit diff showed only the last hunk (line 28), which suggests it compares against its last backup. git diff against HEAD shows all four changed lines and nothing else.

## Test run (scripts/with-node.sh npx vitest run tests/unit/trdd-archivable-states.test.ts)
┌──────┬──────────────────────────────────────────────────────────────────────────────┬─────────┐
│ Test │ Description                                                                  │ Outcome │
┡━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━┩
│ (a)  │ the archivable set is exactly completed, cancelled and superseded            │ success │
├──────┼──────────────────────────────────────────────────────────────────────────────┼─────────┤
│ (b)  │ trdd-authz re-exports the SAME set object, not a copy                        │ success │
├──────┼──────────────────────────────────────────────────────────────────────────────┼─────────┤
│ (c)  │ trddgrep imports trdd-verb-decision only after the verified-aid branch opens │ success │
└──────┴──────────────────────────────────────────────────────────────────────────────┴─────────┘

## Neuter run
Temporary needle import('../lib/trdd-verb-decision-NEUTER-ABSENT.ts'), a string with zero matches in trddgrep.mjs. Vitest exited 1. Test (c) failed at tests/unit/trdd-archivable-states.test.ts:26 with AssertionError: expected -1 to be greater than or equal to 0. That is the positive-control assertion on importIdx, so the red comes from the needle not being found, not from the ordering. The real needle was restored, the NEUTER-ABSENT count in the test file is 0, and the re-run is green (3 of 3, exit 0).

┌──────────────────────────────┬─────────┬──────────────────────────────────────────────────────────────────────────────────┐
│ Run                          │ Outcome │ Reason                                                                           │
┡━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━━╇━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┩
│ original needle              │ success │ all three tests pass                                                             │
├──────────────────────────────┼─────────┼──────────────────────────────────────────────────────────────────────────────────┤
│ neuter (absent needle)       │ fail    │ positive control at line 26: expected -1 to be greater than or equal to 0        │
├──────────────────────────────┼─────────┼──────────────────────────────────────────────────────────────────────────────────┤
│ restored needle, re-run      │ success │ all three tests pass                                                             │
└──────────────────────────────┴─────────┴──────────────────────────────────────────────────────────────────────────────────┘

## Not proven or left open
1. The ordering assertion (importIdx greater than aidIdx) and the count assertion (line 28) were not shown to redden. The neuter stopped at the line-26 positive control, so lines 28 and 29 were never reached. Moving the import above the aid branch needs an edit to scripts/trddgrep.mjs, which is outside this task write scope.
2. The needle matches only the dynamic form. A static top-level import of trdd-verb-decision added beside the lazy one would leave test (c) green. trddgrep.mjs has only three top-level imports today (fs, path, process). The old test had the same property; it was not changed here.
3. Tests (a), (b) and (c) have no docstrings. The standing rule asks for one where missing. It was not added because the task scoped the edit to the needle and comment. The tables use the test names.
4. tsc and eslint were not run. The change is string literals and comments in one test file, and the task asked only for vitest.

## Scratch files (absolute paths)
- /private/tmp/claude-501/-Users-USER-ai-maestro/b7ba3a26-1875-4e59-b1c2-6d7a1c3e0c44/scratchpad/needle.txt (final green run; overwritten by the post-restore run)
- /private/tmp/claude-501/-Users-USER-ai-maestro/b7ba3a26-1875-4e59-b1c2-6d7a1c3e0c44/scratchpad/neuter-run.txt (neuter red run)
- /private/tmp/claude-501/-Users-USER-ai-maestro/b7ba3a26-1875-4e59-b1c2-6d7a1c3e0c44/scratchpad/final-diff.txt (git diff against HEAD)

