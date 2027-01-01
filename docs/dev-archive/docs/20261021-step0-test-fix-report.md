# step0 test fix
- Edited: tests/unit/trddgrep-archived-correction.test.ts (env AIM_PILLAR_ALLOW_WRITE=1 passed, comment updated), tests/integration/pillar-cli-e2e.test.ts and tests/unit/pillar-cli-install.test.ts (comments only).
- Neuter (guard throw in lib/pillar/edit-guard.ts replaced by return): 5 of 10 failed: "a non-qualifying edit is refused by the archive guard", "a plain prose edit is refused...", "an AGREEING claim ... is refused", "an UNPROVABLE claim ... is refused", "replacing the false line with arbitrary prose is refused". File restored; git diff --stat empty.
- Normal run: 3 files, 53 tests passed. tsc --noEmit: exit 0, 0 errors.
- Note: edits were applied with a python replace (not fastedit), each asserted unique-match.
