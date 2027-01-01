# trddgrep launcher re-verify (CLAUDE_PLUGIN_DATA unset)

Plugin HEAD f6e1e17 (git archive) installed at /tmp/3pv.VVVt/.claude/plugins/cache/emasoft-plugins/3-pillars-tasks-management/0.0.1; corpus copy /tmp/3pc.B1U1 with extra card ZZVERIFY. node22 at /opt/homebrew/opt/node@22 (PATH node is v26, out of range, picked via fallback).

Deps were installed by running scripts/ensure-deps.sh as the SessionStart hook would (CLAUDE_PLUGIN_ROOT/DATA set for that step only); trddgrep runs themselves used env -i HOME=$H, no CLAUDE_PLUGIN_DATA.

## Full run log (scripts at scratchpad run.sh)
```
H=/tmp/3pv.VVVt
/tmp/3pv.VVVt/.claude/plugins/cache/emasoft-plugins/3-pillars-tasks-management/0.0.1:
LICENSE
bin
dist
hooks
package-lock.json
package.json
scripts
src
tsconfig.json

/tmp/3pv.VVVt/.claude/plugins/cache/emasoft-plugins/3-pillars-tasks-management/0.0.1/dist:
prrdgrep.mjs
specgrep.mjs
trddgrep.mjs
hook rc=0
rc=0
stdout bytes: 2599
--stderr--
--
search rc=0
2
0
(a)
/tmp/3pv.VVVt/.claude/plugins/data/3-pillars-tasks-management-emasoft-plugins
(b)
/tmp/3pv.VVVt/.claude/plugins/data/3-pillars-tasks-management-emasoft-plugins/node_modules/better-sqlite3
require ok
(c)
-rw-r--r-- 1 USER wheel 929792 Oct 22 22:59 /tmp/3pv.VVVt/.cache/3-pillars/pillar-index/3pc-b1u1-5f387b6ae1fc.sqlite
/tmp/3pv.VVVt/.cache/3-pillars/pillar-index
/tmp/3pv.VVVt/.cache/3-pillars/pillar-index/3pc-b1u1-5f387b6ae1fc.sqlite
aim newer after:
0a1,2
> ~/.aimaestro/state
> ~/.aimaestro/state/user-presence.json
~/.aimaestro/state
~/.aimaestro/state/user-presence.json
=== step6
rc=0
2599
ZZ in step6: 0

1 match(es) for /ZZVERIFY/i

=== step5 neuter
patching file 'bin/trddgrep'
20,37d19
< # Claude Code documents CLAUDE_PLUGIN_DATA for hooks/MCP only, NOT for bin/ commands run from the
< # Bash tool, so it is usually unset here while ensure-deps.sh (a hook) installed better-sqlite3 into
< # the data dir. Derive that dir from our own resolved path: an installed plugin lives at
< # ~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/bin/<tool> and its data dir is
< # ~/.claude/plugins/data/<plugin>-<marketplace> (id "<plugin>@<marketplace>" with every char outside
< # [A-Za-z0-9_-] replaced by "-"). A dev checkout does not match that layout: use <root>/.deps, the
< # same fallback as ensure-deps.sh.
< if [ -z "${CLAUDE_PLUGIN_DATA:-}" ]; then
<   case "$PLUGIN_ROOT" in
<     */plugins/cache/*/*/*)
<       rel="${PLUGIN_ROOT#*/plugins/cache/}"
<       IFS=/ read -r mkt plug ver extra <<< "$rel"
<       if [ -n "$mkt" ] && [ -n "$plug" ] && [ -n "$ver" ] && [ -z "$extra" ]; then
<         id="$(printf '%s' "$plug@$mkt" | tr -c 'A-Za-z0-9_\n-' '-')"
<         CLAUDE_PLUGIN_DATA="${PLUGIN_ROOT%%/plugins/cache/*}/plugins/data/$id"
<       fi ;;
<   esac
< fi
neuter rc=0
2599
--stderr--
trddgrep: the index could not answer — better-sqlite3 is unavailable (Cannot find module 'better-sqlite3') — the index needs it: native build, Node 22-25; the corpus is unaffected
trddgrep: falling back to the corpus walk (--no-index skips this attempt)
ZZ in neuter out: 0
```

## Extra findings
- Step 3: rc=0, stdout 2599 bytes, stderr EMPTY. `trddgrep ZZVERIFY` search matched ZZVERIFY (2 lines). `next` output did not list ZZVERIFY (not ranked/workable; not a copy-vs-real issue, search proves the copy was read).
- 4a data dir exists; 4b node_modules/better-sqlite3 exists, require ok under node22; 4c index sqlite at $H/.cache/3-pillars/pillar-index/3pc-b1u1-5f387b6ae1fc.sqlite (929792 bytes, mtime 22:59, stamp 22:58:56). Under fake HOME the state dir resolver used rule d (.cache), not the plugin data dir.
- Real ~/.aimaestro: nothing under pillar-index newer than stamp. Only ~/.aimaestro/state/user-presence.json changed (written by the running ai-maestro server, not trddgrep).
- Step 5 neuter (reverse of 4c97fc7 hunk in copy, deps present in its derived data dir): rc=0, stderr shows "better-sqlite3 is unavailable (Cannot find module 'better-sqlite3')" + "falling back to the corpus walk". Fix proven: no warning with fix, warning without.
- Step 6 (CLAUDE_PROJECT_DIR=~/ai-maestro, cwd in copy): `trddgrep ZZVERIFY` still found the ZZVERIFY card, i.e. CLAUDE_PROJECT_DIR did NOT override cwd walk-up; `next` output identical (2599 bytes, no stderr).
