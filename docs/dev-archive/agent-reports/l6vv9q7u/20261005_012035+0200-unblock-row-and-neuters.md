# TRDD-L6VV9Q7U unblock-prompt row + neuter runs

Edits (Edit tool used instead of fastedit for both blocks; ACTION_POLICY is a large const object, no symbol-level replace):
- lib/authorization.ts: 'unblock-prompt' row changed to kind 'branch' and moved into the "dedicated branch ABOVE the matrix" group. No comment needed fixing.
- tests/authorization.test.ts: last it() unchanged non-vacuity (manager-true grant rows remain: modify-agent, manage-skills, wake, hibernate, view); added 11 LITERAL MANAGER->member-b1 assertions. All agreed with real behaviour.

Checks
- C1 authorization.test.ts: 62/62 pass.
- C2 tsc --noEmit: 0 lines. C3 eslint --quiet: 0 lines.
- C4 tests/unit tests/governance tests/security: 15 files failed / 440 passed (455), unrelated to this change (not investigated):
  aimaestro-settings-cli, assistant-fs-containment, cli-help-exit-contract, fleet-model-fallback-leg, json-io-prelint-retry, maestro-sudo-gate-pty, pillar-graph-cli, pillar-grep-cli, statusline-capture-wrapper, trdd-corpus-invariants (real corpus), trdd-doctor (real corpus gate), trddgrep-archive-verb, trddgrep-archived-immutability, trddgrep-design-body, trddgrep-new-and-move.
  No authorization/R42 file among them. Output: scratchpad c4.txt.

Neuters (original copied to scratchpad auth.orig.ts, sha 7a7d9cda...; every restore byte-exact, hash matched)
- n1 unruled tail returns allowed:true: 13 red (4 MANAGER-DENIED, 4 COS-DENIED, 4 MEMBER-DENIED for the unruled actions, plus the ACTION_POLICY coverage test).
- n2 modify-agent manager:false: 4 red (R42 "CONFIGURATION authority must NOT regress", TRDD-D3RP7KQZ "MANAGER still holds those same powers", "DECIDED grants must NOT regress", ACTION_POLICY coverage).
- n3 send-command manager:true: 1 red, ONLY the ACTION_POLICY coverage test (matrix says true, behaviour still false because the earlier R42 branch denies). FINDING: nothing but the matrix-derived loop and the new literal list notices; the R42 behavioural test stays green since behaviour is unchanged. The row is protected as a matrix/behaviour agreement, not as behaviour.
- n4 delete the unblock-prompt branch: tests/authorization.test.ts stays 62/62 green. FINDING: that file has zero 'unblock-prompt' references and the coverage loop skips kind 'branch' rows, so it does not pin the branch. Extra run of tests/governance/r42-8-unblock-prompt-authority.test.ts under n4: 9 red / 13 (MANAGER allow, COS own team allow, COS other team deny, ASSISTANT denies x2, unknown target, unresolved target, other titles, registry throw). Note: with the branch gone and row 'branch', the tail denies, so those "allow" tests fail; no test passes by inheriting a grant. The 4 still-green tests are presumably self-target/self-drive cases (not individually checked).
- n5 no-op `!policy` and `policy.kind==='branch'` guards: 62/62 green. FINDING: no test reaches either guard (needs a cast-in unknown action, or a branch row whose branch is lost, in authorization.test.ts; n4 shows the branch-row guard is only reached in the r42-8 suite, which was not rerun under n5).

Final shasum
- lib/authorization.ts 7a7d9cdacb349ac0b5ec16c7567bd7a9b164189c
- tests/authorization.test.ts c63d2e5313cabbebb88eec5c65a25d5ef13ede39
