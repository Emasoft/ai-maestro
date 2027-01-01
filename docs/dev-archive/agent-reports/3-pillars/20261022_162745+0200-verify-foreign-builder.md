# verify foreign-builder (TRDD-7KY62GNB 2.3) - builder report

Files: lib/pillar/index-db.ts (foreignBuilderStamp exported + used by openIndex; takeoverForeign option; takeOverForeign + busyFault + TAKEOVER_BUSY_TIMEOUT_MS=250; nuke now also removes -journal; SCHEMA_DIGEST doc note incl. stale .next note), lib/pillar/index-verify.ts (state foreign-builder after BEGIN IMMEDIATE; sweep comment, tick line with <=5 slugs +N more; doc count Seven/six), scripts/trddgrep.mjs (rank map; --repair passes takeoverForeign, busy -> "<file>: busy - another writer holds it; retry", exit 2), tests in pillar-index-verify.test.ts and pillar-index-builder-stamp.test.ts.
Takeover order (amendment superseding #1): probe BEGIN IMMEDIATE (250ms) -> recordHeal naming both stamps -> unlink main/-wal/-shm/-journal -> ROLLBACK+close probe -> normal attempt. Item-1 original (hold probe past create) was written first, then rewritten.

## Checks
tsc exit 0, 0 lines | eslint --quiet exit 0, 0 lines | two files: 2 files, 71 tests pass | tests/unit/pillar minus pillar-grep-cli: 19 files, 328 tests pass
SCHEMA_DIGEST = 1281849066 (index-db.ts:83); SCHEMA_VERSION = 5 (index-db.ts:34)

## Neuters (each proven by diff vs /tmp backup, restored, cmp clean)
a drop application_id read in verify: reddens "reports foreign-builder and leaves main file byte-identical", "sweep records NOTHING ... tick" (busy ordering-control stays green, as designed)
b drop takeover call: reddens stamp "takeoverForeign rebuilds...", stamp "takeoverForeign ... BEGIN IMMEDIATE is busy", verify-CLI "--repair takes it over", verify-CLI "--repair ... writer active ... busy line"
c broaden exemption (ignore version): reddens stamp "takeoverForeign never takes over a NEWER index" (so no extra exempted-set assertion added)
d drop lock probe: reddens the same 4 as b
The existing stamp test "a foreign stamp is refused: ... untouched" (guard that the shared-predicate refactor left openIndex unchanged) stayed GREEN under every neuter and in the final run.

## Item 6 fallback findings
- trddgrep: scripts/trddgrep.mjs:528-541 tryIndex catches ANY throw (incl. foreign-builder) and falls back to the walk, loud.
- pillars-lint: scripts/pillars-lint.mjs:110 danglingTrddRefs (index-open.ts:165) has NO fallback by design (comment :100-105); foreign-builder throw -> uncaught -> exit 2 "could not run". Reported, not changed.
- index-open.ts:133 loadTrddGraphViaIndex only called by trddgrep tryIndex (:531). bench-cold-index.mjs:58 plain openIndex, would throw.
- prrdgrep.mjs / specgrep.mjs: no openIndex/index-open reference (grep), so no index consumer; `index-verify --repair` only syncs TRDD_KIND (trddgrep.mjs:1072) though SPEC_KIND/PRRD_KIND exist (kinds.ts:253,290). The tick line (index-verify.ts ~383) names trddgrep for everything; today only trddgrep owns an index, so that is correct; prrdgrep/specgrep would need their own verb if they ever get one.

## Amendments individually
1 (first msg, hold probe past create): applied then SUPERSEDED/rewritten by msg 2 order; WHY comment + "writers only, readers orphaned, WAL has no reader-proof lock" in takeOverForeign doc and body. Existing code reworked.
2 scope: takeoverForeign only at trddgrep.mjs --repair path; --all --repair already exits 2; test "--all --repair is refused (exit 2) ... untouched" (fresh test).
3 sweep test asserts verdict state first (fresh; neuter a reddens it).
4 bytes/mtime: main file only, docstring says sidecars may change; labelled PROPERTY test (written fresh, then edited: I first added sidecar asserts and removed them per msg 2).
5 neuter c reddens the downgrade test: reported.
6 reported above.
7 busy: actionable line + exit 2 (fresh code + CLI test; stderr has no stack). downgrade under --repair: unchanged; rethrown uncaught from openIndex (INFERRED from code, not run).
8 tick line appends basenames (edited existing line), substring kept.
9 full pillar run done as above (vitest --exclude).
10 stale .next note added to SCHEMA_DIGEST doc.
msg2: index located via existing indexPath(corpusKeyFor(designDir)) (unchanged); tick capped 5 + "+N more" (edit of existing line); busy test labelled ORDERING CONTROL; downgrade test originally compared bytes and failed (applyPragmas switches newer index to WAL, pre-existing); changed to compare user_version/application_id.
Unverified: "+N more" cap has no test; takeover under a concurrent reader not tested. Note: one scripted python edit was used once to rewrite the openIndex head (diff checked, tsc clean).

## Addendum: inode/identity fix + B2 + B3 (index-db.ts takeOverForeign)
Applied (rewrote the function I had written): stat before -> open probe -> BEGIN IMMEDIATE (busy -> busyFault; other non-busy error -> return, normal heal path decides) -> stamp via foreignBuilderStamp -> stat after; stamp null / stat gone / ino or dev changed -> ROLLBACK, return, nothing deleted (WHY comment + doc line) -> nuke -> verify main file gone -> recordHeal -> ROLLBACK -> close. Added statOrNull (ENOENT only).
B3: nuke, then existsSync check; if still present: ROLLBACK, throw IndexFaultError (code 'corrupt': IndexFaultCode has no 'damaged'), ledger untouched. recordHeal now after nuke. UNVERIFIED: no test drives a nuke failure.
B2: structurally satisfied, not changed: takeOverForeign runs once per openIndex call; if the rebuild attempt then throws foreign-builder it is in NEVER_HEALED and rethrown without any second nuke. UNVERIFIED by test (no seam to recreate the path between close and rebuild).
Inode swap: UNVERIFIED by test (no seam added to run a callback between open and lock).
Checks: tsc exit 0/0 lines; eslint --quiet exit 0/0 lines; two test files 2 passed, 71 tests.
Neuter d (BEGIN IMMEDIATE -> SELECT 1): exit 1, reddens 5: stamp "takeoverForeign against a file ... BEGIN IMMEDIATE ... busy", "never takes over a NEWER index", "rebuilds a foreign-builder index"; verify-CLI "--repair ... takes it over", "--repair ... writer active ... busy line".
New neuter (delete inode/dev compare): exit 0, NOTHING reddens - confirms the inode check is untested (gap above). File restored, cmp clean.
Not done per instruction: no new CLI flag; pillar full suite not rerun after this addendum (last run 19 files/328 pass before it).

## Addendum 2: --take-over-foreign flag + test seams (USER decision)
Applied: scripts/trddgrep.mjs - KNOWN_FLAGS += --take-over-foreign; `--take-over-foreign` without `--repair` -> usage line, exit 2; openIndex gets takeoverForeign only when both flags given; plain --repair on a foreign index catches foreign-builder, prints "<basename>: built by another trddgrep binary (stamp X, ours Y) - rerun with --repair --take-over-foreign ...", exit 2, disk untouched; help text documents the flag and the -wal/-shm unlink hazard. index-verify.ts tick/doc now say `trddgrep index-verify --repair --take-over-foreign` (substring kept; test updated). index-db.ts: test-only OpenOptions seams `_takeoverBeforeLock` (between probe open and BEGIN IMMEDIATE) and `_takeoverAfterDelete` (after delete, before rebuild; extra seam I added to drive B2).
Tests (fresh): plain --repair foreign -> exit 2, bytes identical, stderr names flag; --take-over-foreign alone -> exit 2; inode swap via hook -> nothing deleted, replacement byte-identical, no ledger; B2 once-only -> throws foreign-builder, exactly 1 ledger entry. Existing takeover/busy CLI tests switched to the new flag (edited).
Mistake caught: a stray `x` statement briefly landed in takeOverForeign from a mis-aimed fastedit; removed before any run; tsc clean.
Checks: tsc 0/0 lines; eslint --quiet 0/0; two files 75 tests pass; tests/unit/pillar minus pillar-grep-cli: 19 files, 332 pass.
Neuters: inode compare deleted -> exit 1, reddens "takeoverForeign deletes NOTHING when the path is swapped ... (inode guard)". B2 neuter (drop foreign-builder from NEVER_HEALED) -> exit 1, reddens "takeover happens at most ONCE ...", "a foreign stamp is refused ...", the inode-guard test, and CLI "plain --repair on a foreign index changes nothing ...". Files restored, cmp clean.
Still UNVERIFIED: B3 nuke-failure path (no test).

## Addendum 3 (round 4)
Re-read before editing: takeOverForeign, openIndex foreign check, tests, help text.
1 index-db.ts takeOverForeign rewritten: main file deleted first and checked (survivor -> ROLLBACK, plain Error "index is untouched and nothing was recorded", no sidecar touched); then -wal/-shm/-journal deleted and all four verified absent before recordHeal (survivor -> plain Error, nothing recorded). Test-only seam `_takeoverNuke` (OpenOptions, documented never-production, no CLI path) replaces each deletion. Comments softened (residual microsecond window after 2nd stat), "its own heal decides" corrected (pre-existing lock-less nuke, unchanged), doc bullet split into ORDER and WHAT THIS PROVES. takeOverForeign now takes a `seams` object ({beforeLock, remove}) (edit of what I wrote earlier).
2 openIndex foreign fault: detail uses foreignBuilderStamp's return value; text now "answering from the walk; NOT damage; to replace it, run `trddgrep index-verify --repair --take-over-foreign` in that corpus". (A separate `stamp` read remains because it is used after the check.)
3 tests (fresh): (a) ordering test with extra column + foreign stamp; (b) tick cap 6 files -> 5 basenames + ", +1 more"; (c) plain --repair CLI test extended (no -wal/-shm, no ledger; exit 2/flag/bytes were already there); (d) --take-over-foreign on healthy index: exit 0, 0 heals; B3 test. DEVIATION: B3 test pre-creates `-shm`, not `-wal`: SQLite itself opens a non-empty -wal beside a rollback-mode DB and removes it on close (first attempt failed with ENOENT on the wal), so a vanished -wal could not be attributed to takeover.
4 help text: states other processes with the index open can corrupt the rebuilt index, and to stop/rebuild any older-bundle ai-maestro server first (yarn build, pm2 restart).
5 cosmetics: new `it(` indented, whitespace-only line removed, blank/comment line before new describes in both files (done with a comment line because fastedit refuses empty snippets).
Checks: tsc exit 0/0 lines; eslint --quiet exit 0/0 lines; two files 2 passed/79 tests; tests/unit/pillar minus pillar-grep-cli: 19 files/336 pass, exit 0. SCHEMA_DIGEST=1281849066, SCHEMA_VERSION=5.
Neuters (diff shown each time, restored, cmp clean):
- order: foreign check disabled in verify (`foreign !== null && false`; equivalent in outcome to moving it below validateAt, NOT literally moved) -> reddens: ordering test, "reports foreign-builder and leaves main file byte-identical", "sweep records NOTHING ... tick", "the tick lists at most 5 ...".
- (e) drop `currentVersion(db) === SCHEMA_VERSION` from foreignBuilderStamp -> reddens: "takeoverForeign never takes over a NEWER index", "g: a foreign stamp on a NEWER schema is a downgrade", "a foreign stamp at an older user_version is migrated ...".
- B3 (existsSync(file) check disabled) -> reddens the B3 test.
