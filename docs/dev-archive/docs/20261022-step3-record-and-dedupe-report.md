# Step 3 record and dedupe report

TASK A: STATE line 31 of 7KY62GNB replaced: Step 3 DONE under amended criteria (not clean PASS, check 6 criterion waived), two bundling requirements, observation, open risk (path spelling alternation, unverified), not-verified list; NEXT ACTION = plan Step 4. updated bumped.
TASK B: 0JEX8XKF got two approval-log lines (duplicate of VM3ZHVO5; argument preserved; MANDATE-FORGED root cause may sit in D5Z6B91H / NFJILSTT), moved to cancelled (design/archived, rename staged by the tool, not committed; first move attempt refused without --approver, retried with main-agent@ai-maestro). VM3ZHVO5 got one approval-log line. 0JEX8XKF was not previously named in VM3ZHVO5.

validate rc=1 (corpus-wide findings pre-existing); findings naming 7KY62GNB/0JEX8XKF/VM3ZHVO5: none. Output: /private/tmp/claude-501/s3-validate.txt

Only changed files by me: the three cards (plus 0JEX8XKF rename). Other modified files in git status were pre-existing (gitStatus snapshot). Diff stat:
 .claude/scripts/subagent-write-guard.sh            | 16 ++++++++++++----
 .janitor.toml                                      | 11 ++++++++---
 ...e-graph-false-complete-successor-mechanism-v.md |  4 ++--
 ...ep-fix-row-in-governance-trdd-kanban-md-succ.md |  4 ++--
 ...counts-expired-sessions-and-idle-pollers-as-.md |  5 +++--
 ...cli-pins-are-stale-the-stale-column-count-an.md |  3 ++-
 ...llars-system-into-an-independent-plugin-that.md |  5 +++--
 ...carry-a-self-mandate-on-a-manager-floor-that.md |  3 ++-
 tests/scenarios/SCENARIOS_TESTS_RULES.md           | 22 +++++++++++-----------
 tests/scenarios/agents/README.md                   | 15 +++++++++++++++
 tests/scenarios/scripts/lean/batch-budget-guard.sh |  4 ++--
 tests/scenarios/scripts/state-machine-tick.sh      |  4 ++--
 12 files changed, 64 insertions(+), 32 deletions(-)

diff --git a/design/tasks/TRDD-20261020_012457+0200-VM3ZHVO5-two-pillar-grep-cli-pins-are-stale-the-stale-column-count-an.md b/design/tasks/TRDD-20261020_012457+0200-VM3ZHVO5-two-pillar-grep-cli-pins-are-stale-the-stale-column-count-an.md
index 60be7578f..15354c16d 100644
--- a/design/tasks/TRDD-20261020_012457+0200-VM3ZHVO5-two-pillar-grep-cli-pins-are-stale-the-stale-column-count-an.md
+++ b/design/tasks/TRDD-20261020_012457+0200-VM3ZHVO5-two-pillar-grep-cli-pins-are-stale-the-stale-column-count-an.md
@@ -4,7 +4,7 @@ title: Two pillar-grep-cli pins are stale - the STALE-COLUMN count and the WARN
 column: planned
 status: tasked
 created: 2026-10-20T01:24:57+0200
-updated: 2026-10-20T01:25:33+0200
+updated: 2026-10-22T20:30:37+0200
 current-owner: main-agent@ai-maestro
 created-by: main-agent@ai-maestro
 task-type: bugfix
@@ -24,6 +24,7 @@ approval-datetime: 2026-10-20T01:24:57+0200
 ## Approval log
 
 - 2026-10-20T01:24:57+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
+- 2026-10-22 — duplicate TRDD-0JEX8XKF was cancelled in favour of this card.
 
 ## Problem
 
diff --git a/design/tasks/TRDD-20261020_150922+0200-7KY62GNB-extract-the-3-pillars-system-into-an-independent-plugin-that.md b/design/tasks/TRDD-20261020_150922+0200-7KY62GNB-extract-the-3-pillars-system-into-an-independent-plugin-that.md
index 45bf94773..14322566a 100644
--- a/design/tasks/TRDD-20261020_150922+0200-7KY62GNB-extract-the-3-pillars-system-into-an-independent-plugin-that.md
+++ b/design/tasks/TRDD-20261020_150922+0200-7KY62GNB-extract-the-3-pillars-system-into-an-independent-plugin-that.md
@@ -4,7 +4,7 @@ title: Extract the 3-pillars system into an independent plugin that other plugin
 column: dev
 status: tasked
 created: 2026-10-20T15:09:22+0200
-updated: 2026-10-22T20:16:59+0200
+updated: 2026-10-22T20:30:36+0200
 current-owner: main-agent@ai-maestro
 created-by: main-agent@ai-maestro
 task-type: feature
@@ -28,7 +28,8 @@ eht: [6JTX3ARV, CW45QBII, 442A41SJ, POANUQJJ, A79FJBRQ, 7OX24FZU, CNHB17R3, PJ7H
 
 - Plan: ~/.claude/plans/zesty-percolating-tide.md. Step 2.3, the builder stamp plus the foreign-builder takeover, is 59d2c7d2a, with the record in 724ddb3bb. Step 2.4, the USER-scope design-root resolver, is ea8387cf4 (committed 2026-10-21T23:56:23+0200). Step 2.5 + decideTrddVerb split: reviewed (fork a585821c3ae41a96a) and committed (a1b64c8b6, 5624c0d58); TRDD-65ECACCW (la
 - USER decisions are quoted verbatim in "## Round 3-5 record (2026-10-22)" items 1-2. Via the CLI, takeover happens ONLY through trddgrep index-verify --repair --take-over-foreign; openIndex({takeoverForeign:true}) (the OpenOptions.takeoverForeign option in lib/pillar/index-db.ts, consumed by openIndex) is a programmatic path to the same takeover.
-- NEXT ACTION: plan Step 3 (relocatability proof: esbuild bundle of the 5 entry points, run from outside ai-maestro, including the next/server bundle failure from trdd-authz), then Steps 4 to 9. The derived cards listed in docs_dev/3p-round5-status.md are filed (see eht:).
+- STEP 3 DONE (2026-10-22), relocatability proof, reports docs_dev/20261022-step3-relocatability-report.md and docs_dev/20261022-step3b-relocatability-report.md. Checks 4-9 PASS under the AMENDED criteria, NOT a clean PASS: the original criterion "index mtime and row count unchanged" was NOT met for a real pre-stamp index reached through a symlink (check 6: paths respelled to the realpath, files.
+- NEXT ACTION: plan Step 4 (create the plugin with plugin-dev), then Steps 5 to 9. The derived cards listed in docs_dev/3p-round5-status.md are filed (see eht:).
 - OPEN RISKS: (a) WRITER of the 531618039 provenance stamps, narrowed by measurement 2026-10-22 (tracked on TRDD-3Z5OT22O): ruled out only for .next-bundled code (BUILD_ID 2026-10-17, measured); whether the running server loads lib/pillar via tsx at runtime is UNMEASURED. Measured basis: the prebuilt .next BUILD_ID is dated 2026-10-17T04:01:05+0200, before 1cbe9820b (2026-10-22T00:39:12+0200). UN
 
 - OPEN: the Step 8 check (does the old binary ignore a non-zero application_id). Until Step 8 runs, the running .next server is an older builder; do not run a takeover before it.
