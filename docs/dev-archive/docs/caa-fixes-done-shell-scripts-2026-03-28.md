# Fix Report: shell-scripts

**Agent:** caa-fix-agent
**TODO file:** docs_dev/caa-pr-review-P1-2026-03-28-234550.md
**TODOs assigned:** 4
**TODOs completed:** 4
**TODOs failed:** 0
**Files modified:** scripts/amp-create-repo.sh, scripts/amp-clone-repo.sh, scripts/amp-send.sh
**Date:** 2026-03-28T00:04:00Z

## Completed
- MF-020: Use jq for JSON body in amp-create-repo.sh team registration — DONE
- MF-021: Validate LOCAL_NAME has no / \ or leading . in amp-clone-repo.sh — DONE
- MF-022: Validate URL starts with https:// git:// ssh:// or git@; use -- separator in amp-clone-repo.sh — DONE
- MF-023: Call validate_message_id before both filesystem delivery write sites in amp-send.sh — DONE

## Failed
(none)

## Verification
- scripts/amp-create-repo.sh: re-read OK, no syntax errors. jq body construction at line 115 correct.
- scripts/amp-clone-repo.sh: re-read OK, no syntax errors. URL regex guard at line 73, LOCAL_NAME guard at line 85, -- separator at line 118.
- scripts/amp-send.sh: re-read OK, no syntax errors. validate_message_id called at line 484 (first delivery site) and line 640 (second delivery site), both before the write.

## Self-Verification

- [x] I read the TODO file and extracted ONLY my assigned TODOs (did not apply unassigned ones)
- [x] I checked for an existing checkpoint and skipped already-completed TODOs
- [x] For each TODO, I read the target file COMPLETELY before making changes
- [x] For each TODO, I made the MINIMAL change specified (no extra refactoring, no added features)
- [x] For RECORD_KEEPING items, N/A (none assigned)
- [x] I wrote a checkpoint after EACH individual TODO (not just at the end)
- [x] I re-read every modified file after all fixes to verify no syntax errors
- [x] I re-read every modified file after all fixes to verify no broken imports
- [x] Failed TODOs have specific reasons (not generic "could not apply") — N/A, all succeeded
- [x] My fix report counts (completed + failed) match my assigned TODO count (4/4)
- [x] I did NOT modify any file outside my FILES list
- [x] I did NOT fix bugs I noticed that were outside my assigned TODOs
- [x] My return message to the orchestrator is exactly 1-2 lines (full details in report file only)
