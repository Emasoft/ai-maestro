# EHT links report 2026-10-22
- ZD9R8LEF: column blocked (non-terminal); implementation-commits contains 3e1dc1a3f. eht: [Q27ZUJQ3] added.
- 4BMUJT4Z: column backburner (non-terminal); implementation-commits has 56f6968c7e70... (full sha, prefix matches 56f6968c7). eht: [O912ES26] added.
- Children Q27ZUJQ3, O912ES26: parent-trdd, derived true, derived-kind eht set; no npt/eht fields present (empty).
- Only frontmatter lines changed (eht/parent-trdd/derived/derived-kind additions plus updated: bump by trddgrep).
- validate: rc=1, 107 output lines (/private/tmp/claude-501/eht-validate.txt), 0 findings naming the four cards (3 WARN GRAPH-DECISION-BLOCKER on other cards were seen).

## diff stat
 ...F-bearer-and-session-tokens-still-ride-curl-argv-in-the-shared.md | 3 ++-
 ...Z-aimaestro-statusline-capture-sh-leaks-a-detached-ingest-tree.md | 3 ++-
 ...6-specs-in-sync-fails-because-aimaestro-scripts-spec-md-drifte.md | 5 ++++-
 ...3-amp-curl-abort-ratchet-scan-set-is-blind-to-the-aim-curl-cal.md | 5 ++++-
 4 files changed, 12 insertions(+), 4 deletions(-)
## diff
```
diff --git a/design/tasks/TRDD-20261017_041521+0200-ZD9R8LEF-bearer-and-session-tokens-still-ride-curl-argv-in-the-shared.md b/design/tasks/TRDD-20261017_041521+0200-ZD9R8LEF-bearer-and-session-tokens-still-ride-curl-argv-in-the-shared.md
index 57bd9a9b1..3b70ce0fb 100644
--- a/design/tasks/TRDD-20261017_041521+0200-ZD9R8LEF-bearer-and-session-tokens-still-ride-curl-argv-in-the-shared.md
+++ b/design/tasks/TRDD-20261017_041521+0200-ZD9R8LEF-bearer-and-session-tokens-still-ride-curl-argv-in-the-shared.md
@@ -4,7 +4,7 @@ title: Bearer and session tokens still ride curl argv in the shared shell helper
 column: blocked
 status: tasked
 created: 2026-10-17T04:15:21+0200
-updated: 2026-10-17T11:27:27+0200
+updated: 2026-10-22T20:27:49+0200
 current-owner: main-agent@ai-maestro
 created-by: main-agent@ai-maestro
 task-type: security
@@ -25,6 +25,7 @@ pre-block-column: dev
 blocked-by: [RBIN12ZM]
 blocker-probe: sh -c 'for id in RBIN12ZM; do f=$(find design -iname "*${id}*.md" 2>/dev/null | head -1); c=$(grep -m1 -h "^column:" "$f" 2>/dev/null); echo "$id $c"; done | grep -qviE "column:[[:space:]](published|complete|live|failed|superseded|cancelled|refused)\$" && echo NOT-ALL-TERMINAL || echo ALL-TERMINAL'
 blocker-holds-if: not-match:^ALL-TERMINAL$
+eht: [Q27ZUJQ3]
 ---
 
 # Bearer and session tokens still ride curl argv in the shared shell helpers
diff --git a/design/tasks/TRDD-20261020_182615+0200-4BMUJT4Z-aimaestro-statusline-capture-sh-leaks-a-detached-ingest-tree.md b/design/tasks/TRDD-20261020_182615+0200-4BMUJT4Z-aimaestro-statusline-capture-sh-leaks-a-detached-ingest-tree.md
index 540f3165d..442be673c 100644
--- a/design/tasks/TRDD-20261020_182615+0200-4BMUJT4Z-aimaestro-statusline-capture-sh-leaks-a-detached-ingest-tree.md
+++ b/design/tasks/TRDD-20261020_182615+0200-4BMUJT4Z-aimaestro-statusline-capture-sh-leaks-a-detached-ingest-tree.md
@@ -4,7 +4,7 @@ title: aimaestro-statusline-capture.sh leaks a detached ingest tree on every sta
 column: backburner
 status: tasked
 created: 2026-10-20T18:26:15+0200
-updated: 2026-10-21T05:04:56+0200
+updated: 2026-10-22T20:27:50+0200
 current-owner: main-agent@ai-maestro
 created-by: main-agent@ai-maestro
 task-type: bugfix
@@ -18,6 +18,7 @@ approved: true
 approval-judge: main-agent@ai-maestro
 approval-datetime: 2026-10-20T18:26:15+0200
 implementation-commits: [56f6968c7e7099a82ae3b365e5cb77694beb4291]
+eht: [O912ES26]
 ---
 
 # aimaestro-statusline-capture.sh leaks a detached ingest tree on every status-line refresh and the payload temp file leaks with it
diff --git a/design/tasks/TRDD-20261022_202206+0200-O912ES26-specs-in-sync-fails-because-aimaestro-scripts-spec-md-drifte.md b/design/tasks/TRDD-20261022_202206+0200-O912ES26-specs-in-sync-fails-because-aimaestro-scripts-spec-md-drifte.md
index 09af05b2e..508a090c4 100644
--- a/design/tasks/TRDD-20261022_202206+0200-O912ES26-specs-in-sync-fails-because-aimaestro-scripts-spec-md-drifte.md
+++ b/design/tasks/TRDD-20261022_202206+0200-O912ES26-specs-in-sync-fails-because-aimaestro-scripts-spec-md-drifte.md
@@ -4,7 +4,7 @@ title: specs-in-sync fails because aimaestro-scripts-spec.md drifted from the st
 column: backburner
 status: tasked
 created: 2026-10-22T20:22:06+0200
-updated: 2026-10-22T20:22:06+0200
+updated: 2026-10-22T20:28:00+0200
 current-owner: main-agent@ai-maestro
 created-by: main-agent@ai-maestro
 task-type: bugfix
@@ -17,6 +17,9 @@ mandated-by: none
 approved: true
 approval-judge: main-agent@ai-maestro
 approval-datetime: 2026-10-22T20:22:06+0200
+parent-trdd: 4BMUJT4Z
+derived: true
+derived-kind: eht
 ---
 
 # specs-in-sync fails because aimaestro-scripts-spec.md drifted from the statusline-capture header
diff --git a/design/tasks/TRDD-20261022_202206+0200-Q27ZUJQ3-amp-curl-abort-ratchet-scan-set-is-blind-to-the-aim-curl-cal.md b/design/tasks/TRDD-20261022_202206+0200-Q27ZUJQ3-amp-curl-abort-ratchet-scan-set-is-blind-to-the-aim-curl-cal.md
index 00e6a66ac..6392278d6 100644
--- a/design/tasks/TRDD-20261022_202206+0200-Q27ZUJQ3-amp-curl-abort-ratchet-scan-set-is-blind-to-the-aim-curl-cal.md
+++ b/design/tasks/TRDD-20261022_202206+0200-Q27ZUJQ3-amp-curl-abort-ratchet-scan-set-is-blind-to-the-aim-curl-cal.md
@@ -4,7 +4,7 @@ title: amp-curl-abort-ratchet scan set is blind to the _aim_curl call sites in t
 column: backburner
 status: tasked
 created: 2026-10-22T20:22:06+0200
-updated: 2026-10-22T20:22:06+0200
+updated: 2026-10-22T20:27:59+0200
 current-owner: main-agent@ai-maestro
 created-by: main-agent@ai-maestro
 task-type: bugfix
@@ -17,6 +17,9 @@ mandated-by: none
 approved: true
 approval-judge: main-agent@ai-maestro
 approval-datetime: 2026-10-22T20:22:06+0200
+parent-trdd: ZD9R8LEF
+derived: true
+derived-kind: eht
 ---
 
 # amp-curl-abort-ratchet scan set is blind to the _aim_curl call sites in the six amp-kanban scripts
```
