# Worker brief r4e: follow-up to 4da3d93ca (TRDD-7KY62GNB parent card)

The rules: You may READ anywhere. Write ONLY through trddgrep, plus your report file. Do not cd. No other card. No git commands.

CARD=~/ai-maestro/design/tasks/TRDD-20261020_150922+0200-7KY62GNB-extract-the-3-pillars-system-into-an-independent-plugin-that.md
T="AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design"

Edit 1 (line 29). --expect "- Plan: ~/.claude/plans/zesty-percolating-tide.md. Step 2.3," --replace "- Plan: ~/.claude/plans/zesty-percolating-tide.md (on the authoring machine only). Step 2.3,"
Edit 2 (line 40). --expect "(~/Code is a symlink to a folder on another volume, so the realpath of this root differs from this spelling, and a slug taken from the path differs by spelling)" --replace "(~/Code is a symlink to a folder on another volume, so the realpath of this root differs from this spelling; the LOCAL slug follows the path as typed (plan DD14), and the plugin session runs from the volume spelling, so its LOCAL slug folder is the volume-spelled one, measured 2026-10-23)"
Edit 3 (line 7). NOW=$(date +%Y-%m-%dT%H:%M:%S%z); --expect "updated: 2026-10-23T18:27:57+0200" --replace "updated: $NOW"

Run each as: AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design edit 7KY62GNB --at-line N --expect "<X>" --replace "<Y>"  (single-quote the payloads; none contains a backtick or a dollar sign except NOW, which you expand first). Abort on any STALE or non-zero exit and report it verbatim.

Checks, all output into the report:
1. git -C ~/ai-maestro diff --stat; git -C ~/ai-maestro diff > ~/ai-maestro/docs_dev/7KY62GNB-round-fix-payloads/r4/r4e.diff  (must be exactly 3 lines changed, on lines 7, 29, 40).
2. grep -c "USER\|EmaUITEK\|713559" "$CARD"  (must be 0).
3. AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design validate > ~/ai-maestro/docs_dev/7KY62GNB-round-fix-payloads/r4/r4e-validate.out 2>&1; echo rc=$?  (baseline: rc 1, exactly 5 ERROR lines, MANDATE-FORGED on 0F5OXA7Y 2JGN9GC8 41M8XTVK JLA4OG1M KU4SI6MQ; count with grep -c "^ERROR").

Report: ~/ai-maestro/docs_dev/7KY62GNB-round-fix-payloads/r4/WORKER-REPORT-r4e.md. Return 2 lines: [DONE/FAILED] r4e - <result>. Report: <path>
