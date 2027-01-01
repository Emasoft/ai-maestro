# Step 4 launcher hardening (TRDD-7KY62GNB)

Repo: /Volumes/EmaUITEK4TBSSD/Code/3-pillars-tasks-management. Commits, in order:
- 4c97fc7 launcher derives CLAUDE_PLUGIN_DATA from ~/.claude/plugins/cache/<mkt>/<plugin>/<ver> (fallback <root>/.deps)
- ed695c7 scripts/find-node.sh shared picker (launchers + ensure-deps)
- 0df3c9a better-sqlite3 pinned 12.11.1 (package.json + lock root entry), npm ci --omit=dev from copied package.json+lock, mkdir lock (10 min stale, 60 s wait), `npm run install` kept
- f6e1e17 LICENSE (MIT, both copyright lines)

Verification (fake layout /tmp/3pinst/.claude/plugins/cache/emasoft-plugins/3-pillars-tasks-management/0.1.0, HOME=/tmp/3pinst):
- ensure-deps with explicit data dir: installed .node file present, .node-major/.src-version written, rc 0.
- Launcher with CLAUDE_PLUGIN_DATA UNSET, `trddgrep next` on copy of ai-maestro/design (git init): rc 0, 25 stdout lines, "better-sqlite3 is unavailable" count 0.
- Neuter (case pattern broken): count 1, "Cannot find module 'better-sqlite3'" + fallback to the walk.
- Concurrency: lock held 5 s -> waiter waited 7 s then exited 0 (found up to date); lock held >60 s -> skipped after 62 s with warning, rc 0; two simultaneous runs with stamp removed both rc 0, consistent final state.
- shellcheck -x: only info-level SC1091 (source not followed by path) remains; SC2155 and SC2015 fixed by the rewrite.
Not verified: stale-lock (>10 min) break path was not exercised; the scenario where npm itself fails.
Note: the plugin id uses marketplace "emasoft-plugins" only in the test; the launcher derives it from the path.
