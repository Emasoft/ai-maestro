---
trdd-id: 3AUQ2CL9
status: archived
title: creation-helper wizard test writes the developer real haephestos workdir
column: complete
created: 2026-09-05T20:42:22+0200
updated: 2026-10-10T02:49:38+0200
current-owner: ai-maestro-hub-session
created-by: ai-maestro-hub-session
task-type: bugfix
min-approval-requirement: none
assignee: ai-maestro-hub-session
mandate: true
mandated-by: none
approved: true
approval-judge: ai-maestro-hub-session
approval-datetime: 2026-09-05T20:42:22+0200
labels: [tests, containment]
implementation-commits: [b14d7f2ea, fb5dd4c50]
---

# creation-helper wizard test writes the developer real haephestos workdir

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-09-13

CODE LANDED at b14d7f2ea. The card is NOT done: two boxes unmet, and the third measured by a test that could not have failed.

WHAT LANDED: the creation-helper system-owner test redirects HOME to a real mkdtemp for that one file, via beforeAll/afterAll. Production code unchanged. Proven by four mtime readings of the file the route writes: unchanged with the fix, MOVED with the override neutered, unchanged after restore. That neuter is also the attribution evidence -- it is what establishes this test is the writer. Earlier reasoning from janitor heartbeat timestamps was worthless: a fire spawns background work that runs for minutes afterwards, so comparing an instant to two fire times excludes nothing.

BOX 1 (routes resolve per call, or the test redirects HOME before first import): probably met, NOT verified. Nobody confirmed beforeAll runs before the route module is first imported.

BOX 2 (a containment assertion exists in the test): NOT MET. Containment was proven by a measurement in a worker report under the gitignored reports tree. A proof that lives in a transcript guards nothing -- nothing re-runs it, so the next edit to that test can silently reintroduce the write. The box as literally worded is also near-vacuous AND reads the owner private filesystem state: snapshotting the real global agents directory asserts the absence of a side effect the override already prevents, and it must resolve the real HOME BEFORE the override or it snapshots the temp dir and asserts nothing. Prefer the positive inverse -- assert the written file EXISTS inside the temp home after the call. Deterministic, reads nothing private, fails loudly the moment the override breaks. Strike the box wording with that reason rather than silently ticking it.

BOX 3 (full suite leaves the agent workdir root untouched, measured): MEASURED ZERO, MEASUREMENT WORTHLESS. A find over the workdir root after a full suite returned 0 files, and the instrument traverses (45 files against an older date). The flaw: that run had the fix ALREADY ACTIVE, so zero was guaranteed whether or not the route ever writes there. The cited positive control tested a different predicate than the one producing the zero. Nobody has checked that tree under the NEUTER.

AND THE CONCERN IS REAL: the route carries an explicit policy comment reading "ALL operations inside the haephestos agent workdir, READ-ONLY outside" -- naming the very tree box 3 names. That is a COMMENT, so it establishes intent and not behaviour, and it may be stale; but it means box 3 was written by someone who knew about a write there, and it must be settled rather than waved off.

WHY THE FIX PROBABLY COVERS IT ANYWAY: both writers derive from the single process.env.HOME read at line 106 of the ensure-persona route -- ensureHaephestosPermissions takes home as a PARAMETER rather than re-deriving it -- and os.homedir() consults $HOME first on POSIX, so a sibling path built that way is redirected too. Fix plausibly complete; measurement demonstrably incomplete.

TWO TREES, do not conflate them. The dot-claude agents directory holds the Claude Code agent DEFINITION. The home-level agents directory holds the ai-maestro agent WORKDIR. Box 3 names the second. Measurements so far cover the first and the top level of dot-claude only.

NEXT ACTION: read the ensure-persona route lines 21-130 and determine whether any constructible path reaches the agent workdir root -- that answers box 3 structurally, costs one read, mutates nothing. Then write the box-2 positive assertion inside the test.

## Approval log

- 2026-09-05T20:42:22+0200 — MANDATE issued by user (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-09-05T20:43:48+0200 — self-mandate (min-approval-requirement: none) by ai-maestro-hub-session; found while verifying TRDD-E5AAE555.
- 2026-09-05T20:50:13+0200 — identity stamps corrected before the first commit (fc5c8b8e): the create route stamped created-by/mandated-by/approval-judge as user because the call was owner-authenticated with no AID (app/api/trdd/create/route.ts lines 36-44); this is a hub-session self-mandate, so created-by and approval-judge now read ai-maestro-hub-session and mandated-by reads self (Tier-0 spelling). Whether a hub session without an AID should mint as the user is a design question surfaced to the owner.
- 2026-10-10T02:49:37+0200 — All four boxes ticked and card closed by main-agent@ai-maestro, on fb5dd4c50. Box 1: file-picker and raw-materials now resolve the workdir per call. Box 2: met in the positive form this card's STATE prefers (the upload must exist inside the temp home; and a second-temp-home case), NOT the literal real-dir snapshot inside the test. Box 3: MEASURED 2026-10-10 — a listing of the real workdir (8 entries, sizes, mtimes) is byte-identical before and after a full yarn test on fb5dd4c50, and the persona definition file under the user's Claude agents folder kept its 2026-10-07 05:28 mtime; the before-listing was taken about 30 s after a worker began, so that first half-minute is not covered. Box 4: the second-temp-home case, reddened alone with the module-level constant restored while the redirect stayed in force (worker run, 1 red of 24). NOT covered: the raw-materials write path has no test; the ensure-persona route still overwrites the settings file of whichever home it is given and relies on the test redirect; tests/integration/haephestos-pipeline.test.ts builds paths from the real home as constants and was not audited beyond this measurement. That suite run had 4 failing files, none in this area: the two pillar-grep corpus pins, and three load timeouts that pass alone.
- 2026-10-10T02:49:38+0200 — COMPLETE by main-agent@ai-maestro. all boxes ticked; full-suite measurement clean.

## Problem

Wizard tests that exercise the creation-helper API routes are not sandboxed: they hit the same filesystem paths the routes compute for the real Haephestos agent.
A plain `yarn test` on a developer machine rewrites the live Haephestos helper's settings and drops files into its uploads directory under `~/agents/haephestos/` — the developer's REAL agent workdir, not a fixture.
Measured 2026-09-05 20:00-20:35: `~/agents/haephestos/` was rewritten at 20:02:02 — `.claude/settings.local.json` (the permissions allowlist, 648 B) overwritten, `uploads/e4e8e23f-raw.txt` (1 byte) created, and an empty `toml/` created.
Writers: `app/api/agents/creation-helper/ensure-persona/route.ts`:70-84 ("Always overwrite settings.local.json", plus mkdir uploads) and `app/api/agents/creation-helper/file-picker/route.ts`:12 (`const UPLOAD_DIR = join(homedir(), 'agents', 'haephestos', 'uploads')` — evaluated at MODULE LOAD, so per-test env stubbing cannot redirect it).
The test that produced the 1-byte upload: `tests/unit/creation-helper-wizard-system-owner.test.ts`:188 `fd.append('file', new File(['x'], 'raw.txt', …))` — that file contains no HOME redirect and no `os.homedir` mock (grep it to confirm).

## Root cause

`app/api/agents/creation-helper/file-picker/route.ts`:12 fixes `UPLOAD_DIR = join(homedir(), 'agents', 'haephestos', 'uploads')` at MODULE LOAD time, so any HOME redirect a test applies with `vi.stubEnv('HOME', …)` inside a test body cannot reach it — the constant was already computed against the real $HOME when the module was first imported.
`ensure-persona/route.ts`:70-84 unconditionally overwrites `settings.local.json` for whichever workdir it is handed; nothing in the test suite substitutes a temp workdir path, so the handler operates on the real `~/agents/haephestos/` on disk.

## Proposed fix

Prefer (a): make both routes resolve the agent workdir PER CALL, mirroring `app/api/agents/creation-helper/cleanup/route.ts`:35 which already reads `process.env.HOME` inside the handler instead of at module load. Alternative (b): have the test redirect `process.env.HOME` to a tmpdir BEFORE the route module is first imported (top-level, ahead of the import statement) — fragile because import order/caching can defeat it.
INFERRED (not measured): the same unredirected routes are also imported by `tests/integration/haephestos-pipeline.test.ts` and `tests/services/creation-helper-service.test.ts` — list them as suspects to re-check once the fix lands, not as confirmed writers.

## Verification

Prove containment by snapshotting `~/agents/haephestos/` (recursive listing + mtimes) before and after the affected test file(s) run; the snapshot and mtimes must be byte-identical. Contrast: `tests/haephestos-cleanup.test.ts` and `tests/haephestos-launch.test.ts` (added in commit 3f41f718) are contained by construction and can serve as the pattern to copy.

## Acceptance

- [x] routes resolve the agent workdir per call (or the test redirects HOME before the module is first imported)
- [x] a containment assertion exists in the test (real-dir snapshot unchanged before/after)
- [x] full `yarn test` leaves `~/agents/haephestos` untouched (measured, not assumed)
INCIDENT 2026-10-07T05:28+0200 (a record, not a box — this card's own bug, for real): the worker proving the new containment test removed the HOME redirect as its neuter and ran the file. Per the worker, the cleanup route then ran against the developer's REAL haephestos workdir: one upload and one Finder metadata file deleted, the workdir's local settings file rewritten, two stray uploads left behind. Read by the main session afterwards: that folder holds only the settings file and the two strays; no backup copy sits beside the settings file and no local snapshot exists. Not recovered; exact file names are withheld from this public file and kept in the gitignored report reports/workers/20261007_054500+0200-3AUQ2CL9-incident.md; the owner decides whether the strays are removed.
- [x] Containment for this file is proven against a SECOND temp dir, never by removing the HOME redirect — a neuter that drops the redirect runs the routes against the real home (see the INCIDENT record above).
