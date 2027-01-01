# Full-suite 5 failures: diagnosis (HEAD 778f36eef, branch governance-rules). Diagnose-only; no repo file changed.

Summary: all five are class C (pre-existing on committed HEAD, independent of eab736c60/778f36eef/a1b64c8b6/5624c0d58 and of the uncommitted tree). None is A, B or D.

Separating evidence
- Tests 3,4,5: `trddgrep validate` run on (a) the real tree and (b) a scratch copy of design/ with the 4 modified cards restored from HEAD and untracked TQ3UXYFO removed gives the IDENTICAL (rule,id) rows (diff of `cut -f1-3` empty; 107 rows). So the working-tree card edits (B) change nothing.
- Same 3 tests fail on `git archive 685ad39e0` (10-21 03:23, well before the 10-22 commits) run in scratch with symlinked node_modules: 3 failed / 96 passed. So A is excluded.
- Test 1: drift is in committed script; Test 2: committed script rename. Scratch outputs in scratchpad (val-real.txt, val-copy.txt, arch-685-run.txt, gs/).

## 1. specs-in-sync "gen-specs.mjs --check exits 0" -- C
`gen-specs.mjs --check` prints `DRIFT: design/specs/aimaestro-scripts-spec.md`. Regenerating into a scratch root and diffing: the generated spec embeds the header of scripts/aimaestro-statusline-capture.sh ("THE FIVE PROPERTIES", new property 5 about cancel-path cleanup, new env var AIMAESTRO_STATUSLINE_LEASE_DIR); the committed spec still has "FOUR PROPERTIES". Introduced by 56f6968c7 (10-21 05:02, TRDD-4BMUJT4Z) which changed the script header but did not regenerate the spec. Spec last regenerated ed5be7b5d (09-05). api-spec is in sync.
Fix: `bash scripts/with-node.sh node scripts/gen-specs.mjs` and commit design/specs/aimaestro-scripts-spec.md (alone). Owner: TRDD-4BMUJT4Z author/statusline-capture owner.

## 2. amp-curl-abort-ratchet "the scan set is real" -- C
Assertion: `expected 31 to be greater than 35` (sites.length). The scan regex `=\$\(\s*curl\b` no longer matches the six amp-kanban-*.sh scripts: commit 3e1dc1a3f (10-17, TRDD-ZD9R8LEF, "16 CLIs keep credentials and bodies off curl argv") changed their calls to `RESPONSE=$(_aim_curl ...)` / `$(printf '%s' "$BODY" | _aim_curl ...)`. Floor was 35 (measured 43 on 08-04). This is a real blind spot, not just a stale floor: the ratchet now cannot see those sites (they are guarded with `|| true` today, but a future unguarded one would pass).
Fix: change the regex in tests/unit/amp-curl-abort-ratchet.test.ts to `(?:_aim_)?curl\b` (rough count 41 vs 32 by grep ignoring set -e filter), re-measure and re-pin the floor, and consider also matching the `printf ... | _aim_curl` piped form (lines create-task:352, edit:206, move:160) which the start-anchored regex still misses. Owner: TRDD-ZD9R8LEF author (should have updated the ratchet in 3e1dc1a3f).

## 3. pillar-grep-cli "--min-severity error prints nothing ..." -- C
Test expects 0 ERROR rows; validate emits 5 ERROR MANDATE-FORGED: 2JGN9GC8, JLA4OG1M, 41M8XTVK (column blocked, mandate true, mandated-by none, floor manager, blocked-by "decision: owner must rule on the manager-floor mandate"), and archived superseded 0F5OXA7Y, KU4SI6MQ (same mandate fields). These are the "forged-mandate resting state" cards; 685ad39e0 (10-21, "MANDATE-FORGED gate is a set, not a count", TRDD-41M8XTVK) made the gate see them and parks them until the owner rules (NFJILSTT tracks it). The test file was last touched 10-17 and still pins "0 ERROR". Also fails before the WARN-row assertion is reached.
Fix: owner must rule on the manager-floor mandate (NFJILSTT) so the cards stop being forged (re-issue/approve properly), or, if the resting state is intended, update the test pin to the expected ERROR set (explicit ids) like the WARN list. Owner: user decision on NFJILSTT, then the TRDD-41M8XTVK/NFJILSTT author.

## 4. pillar-grep-cli "--rule STALE-COLUMN prints exactly the 0 ..." -- C
Output: `WARN STALE-COLUMN SBJRNYYY` (design/tasks/TRDD-20260805_173551...-SBJRNYYY-deploy-the-stale-cli.md): column `planned` but its STATE block reads finished. Card committed 4e620c53b / 8f762e8bc (10-09, STATE block added); rule code in lib/trdd-doctor.ts unchanged since 07-28. Test pins 0 and was not updated.
Fix: move/settle card SBJRNYYY per its STATE (verify against git, advance column) -- that is the card owner's per-card judgment; or re-pin the test to the 1 finding. Owner: SBJRNYYY card owner.

## 5. trdd-corpus-invariants "real design/ corpus satisfies every structural invariant" -- C
Violations (3): `decisionBlocker` for 2JGN9GC8, JLA4OG1M, 41M8XTVK: blocked-by entry "decision: owner must rule on the manager-floor mandate" is a pending HUMAN decision with no graph edge that never auto-clears. Same three blocked cards as test 3 (committed content in 685ad39e0).
Fix: same root as 3; either owner rules and the cards leave `blocked`, or the invariant needs an explicit allowance for a deliberate decision-blocker resting state. Owner: user decision, then NFJILSTT/41M8XTVK author.

Not touched by this: uncommitted files (B) and the lazy better-sqlite3 loader / alias removal / decideTrddVerb move (A).
