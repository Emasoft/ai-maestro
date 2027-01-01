# TRDD drain ledger — 2026-10-05T06:55:58+0200

HEAD 8367d2b36, tree CLEAN, branch governance-rules. Nothing pushed, built or deployed. Supersedes docs_dev/TRDD-DRAIN-LEDGER-20261005-0653.md (read it for the per-card next items, still valid except as noted here).

## Since that ledger
- LANDED 06814860d: metadata clear keeps system keys in both modes; role-plugins routes un-shadowed. The uncommitted-work section of the previous ledger is now EMPTY.
- tests/authorization.test.ts repair is COMMITTED (e1b19361f).
- WHOLE SUITE OWED at 8367d2b36 (last full run: clean checkout /tmp/aim-wt-suite at 50b24a09c; since then e7c9f5f57, 8c965ab81, e1b19361f, 06814860d). Widest run since: 121 files / 2132 passed.
- FOR THE OWNER: four test entries (seq 21412-21415) are in the real signed registry ledger — test noise, cannot be removed (TRDD-RB72KQI2).
- Open review points not yet acted on: authorization.test.ts cases 2 and 3 return a fabricated member row for the caller (works because the title is token-derived; use the file fixture row instead); read the uncaught exception of server-boot-dev-mode-guard in the clean checkout; decisions report lacks question 22.

## Open boxes per card
- BZW1QAZ5: 20
- A50RC5G8: 16
- 8E6XMDEX: 16
- XTDMQO68: 7
- EVO7T245: 11
- RB72KQI2: 5
- L1DWSSOZ: 3
- TCDIVXPS: 1
