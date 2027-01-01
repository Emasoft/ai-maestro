# Two failure cards (2026-10-22)
Author flag needed: --author main-agent@ai-maestro (trddgrep refused without it). Cards are in column backburner, uncommitted.

## O912ES26 specs-in-sync
Path: design/tasks/TRDD-20261022_202206+0200-O912ES26-specs-in-sync-fails-because-aimaestro-scripts-spec-md-drifte.md
Command: bash scripts/with-node.sh node scripts/gen-specs.mjs --check -> "DRIFT: design/specs/aimaestro-scripts-spec.md", exit=1.
Cause (from diagnosis, 56f6968c7 changed statusline-capture header without regenerating spec; not re-measured by diffing).

## Q27ZUJQ3 amp-curl-abort-ratchet
Path: design/tasks/TRDD-20261022_202206+0200-Q27ZUJQ3-amp-curl-abort-ratchet-scan-set-is-blind-to-the-aim-curl-cal.md
Command: npx vitest run tests/unit/amp-curl-abort-ratchet.test.ts -> "expected 31 to be greater than 35".
Cause measured: regex line 60 needs "=$( curl"; 3e1dc1a3f (10-17) switched six amp-kanban-*.sh to _aim_curl (grep -rlE '=\$\(.*_aim_curl' --include='amp-kanban-*.sh' lists all six; 12 lines across amp-*.sh). 3e1dc1a3f did not touch the test file.
