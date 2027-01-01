# Stage 2 scan: bucket `plugins` (TRDD-2PFVKO7P)

## Counts
- bullets: 116 (lines 96-212 of cc-changelog-buckets.md)
- quicksilver run 1 (`qs filter ... --threshold 0.4 --items /tmp/plugins.jsonl`): exit code 0. Receipt: `116 scanned · 95 matched · 32 borderline · 5.1s · jev 42.7k tok ($0.0018) · via openrouter`. It printed 107 bullets (95 at p>=0.40, 12 at p<0.40 in the borderline band); the filter dropped 9 (not printed, below the 0.25 band).
- shortlisted: 107 (matches + borderline). The filter is very permissive here (every bullet mentions plugins); the real discriminator was the grep of ai-maestro code (see evidence).
- ADOPT 1 · REMOVE-WORKAROUND 0 · DEFER 2 · N/A 104 (grouped below, one reason per group).
- Only one qs run was made; no other qs/jgrep run.

## What ai-maestro actually does with plugins (checked, ✓ VERIFIED by reading lines)
- Drives the CLI by `execFile('claude', [...])`, always with an explicit scope and no `-y`: `plugin install ... --scope user|local` (services/element-management-service.ts:983, 1913, 2215, 4933; lib/client-plugin-adapters/claude-adapter.ts:84,101), `plugin update <id> --scope <s>` with `cwd` = project (lib/fleet-plugins-update.ts:196; element-management-service.ts:1175, 4998), `plugin uninstall --scope local --cwd` (element-management-service.ts:9846-9906), `plugin marketplace add|remove|update` (element-management-service.ts:761, 5720, 5728, 5935, 5964, 6028; services/role-plugin-service.ts:990), `plugin disable --all --scope user` and `plugin list [--available] --json`, `plugin validate "<path>"` (app/api/settings/marketplaces/route.ts:1666, 1690, 1703; scripts/agent-plugin.sh:672, 766).
- `plugin list --json` is the ground truth for "installed" (lib/claude-plugin-list.ts:1-35); reads fields id/scope/enabled/version/installPath only.
- READS ~/.claude/plugins/installed_plugins.json: lib/fleet-plugins-update.ts:76,106-135 (scope, projectPath only), lib/cache-prune.ts:344-358 (version pins; a parse failure is treated as empty), lib/agent-teardown.ts:208-228 (scope, projectPath). Reads known_marketplaces.json: lib/marketplace-skills.ts:41-75, services/auto-update-service.ts:589. It never writes either file (grep-provable via write-boundary.ts:291-295 comment and the above readers).
- Tmux injection: lib/agent-commands.ts:51-53 sends `/reload-plugins` into the agent REPL.
- Searched and NOT found in lib/services/app/server.mjs/scripts: `plugin_errors`, `system/init`, `CLAUDE_CODE_PLUGIN_*`, `git-subdir`, `allowManagedPermissionRulesOnly`, `strictKnownMarketplaces`, `plugin configure`, `user_config`, `@synced`, `--accept-command`, `GIT_SSH` (only docs). `--plugin-dir` is passed at scripts/agent-plugin.sh:561-572 (a whole-folder form is not used).

## ADOPT

### v2.1.281-114 (+ v2.1.281-7, v2.1.283-20, v2.1.283-21 ride along)
- Text (281-114): Improved plugin hook-failure errors to name the offending plugin, and added a `claude plugin validate` warning when a shell-form hook leaves `${CLAUDE_PLUGIN_ROOT}` unquoted (it breaks on plugin paths with spaces)
- Verdict: ADOPT (one verification pass, no ai-maestro code change). ? INFERRED for the plugin repos' content, ✓ VERIFIED that ai-maestro already shells out to `plugin validate` (route.ts:1703, agent-plugin.sh:766).
- Change: re-run `claude plugin validate` on the 8 role-plugin repos, the core plugin and the janitor with Claude Code >= 2.1.283, and fix any unquoted `${CLAUDE_PLUGIN_ROOT}` in shell-form hooks, any marketplace.json names that now fail (283-20), any missing outputStyles/themes/monitors/lspServers paths (283-21), and any `.mcp.json` entries dropped at load (281-7). ai-maestro itself needs no edit: handleValidate (route.ts:1688-1708) returns the CLI output verbatim.
- Minimum Claude Code version: 2.1.283 (281-114 and 281-7 need 2.1.281; 283-20 and 283-21 need 2.1.283).
- Repository: the plugin repos (Emasoft/ai-maestro-*-agent, Emasoft/ai-maestro-plugin, Emasoft/claude-plugin, Emasoft/agent-identity, Emasoft/ai-maestro-janitor) and the marketplace repo Emasoft/ai-maestro-plugins (marketplace.json names). Not ai-maestro.
- Verify: `claude plugin validate <repo>` exits 0 with no warning on each repo.

## DEFER

### v2.1.285-3
- Text: Added `claude plugin configure <plugin>` to show a plugin's options and which are unset, or save new values read from stdin with `--values-stdin`
- Verdict: DEFER (needs a user decision). ✓ VERIFIED that ai-maestro has no plugin-options handling (grep for `user_config`, `plugin configure` in lib/services/app/scripts: no hit). Adopting means a new "plugin options" UI/API and a secret-handling decision (values via stdin, never argv). Related 2.1.285-51 (bundled `.mcpb` needing configuration) only matters once options exist.
- Minimum version 2.1.285; repo ai-maestro.

### v2.1.287-1 and v2.1.287-2 (Claude Mods, "You should know")
- Text: Added Claude Mods: plugins may now modify deeper behavior / built-in mod where a side agent watches your back and flags things (opt-in via `/plugin enable cc-plugin-you-should-know@builtin`)
- Verdict: DEFER. ? INFERRED. ai-maestro parses the terminal screen (lib/agent-frame-reader.ts, lib/fleet-liveness-watchdog.ts, lib/fleet-session-scan.ts show screen/state parsing; I did not read their parsing rules). A mod that adds side-agent output or changes the REPL frame could confuse idle/prompt detection and the keystroke injector at agent-commands.ts:51. It is opt-in and first-party-telemetry-gated, so nothing changes by default. Action: before any agent enables a mod, run one agent with it enabled and check the idle detection and `/reload-plugins` injection still work. Also decide whether role-plugins should ever ship mods.
- Minimum version 2.1.287; repo ai-maestro (parser) and the plugin repos if they ship mods.

## NOT-APPLICABLE (grouped; each group says what was checked)

1. Explicit-scope calls make these irrelevant (✓ lib/fleet-plugins-update.ts:196, element-management-service.ts:983/1175/1913/2215/4933/4998 all pass `--scope`): v2.1.281-58 (update without --scope), v2.1.281-57 (uninstall of a disabled project plugin; ai-maestro's uninstall at element-management-service.ts:9846-9906 uses `--scope local --cwd` and surfaces a failure as an error, so a CLI fix only removes a failure mode).
2. ai-maestro never writes installed_plugins.json / known_marketplaces.json, so CLI-side fixes to their rewriting, recovery and records do not change ai-maestro code (✓ readers above): v2.1.283-27, 283-28, 283-57, 283-26, 283-25, 282-37, 282-38, 281-60, 281-149, 280-19, 280-50, 277-37, 274-40, 274-34, 275-10. Readers are tolerant (fleet-plugins-update.ts:129-135 returns {} on parse failure; cache-prune.ts:351-355 same). Note for lib/cache-prune.ts: 2.1.283-28 and 2.1.283-57 mean a damaged file is now preserved beside it; no change needed.
3. CLI-internal install/uninstall/cache correctness, no interface change for an `execFile` caller: v2.1.287-46, 287-48, 287-62, 287-63, 286-37, 286-58, 285-8, 285-11, 285-25, 285-71, 285-72, 284-23, 284-36, 284-56, 283-23, 283-24, 281-55, 281-56, 281-59, 281-60, 281-62, 281-63, 280-49, 280-84, 277-11, 277-31, 277-35, 277-36, 277-38, 277-56, 275-30, 275-51, 274-43, 274-50, 274-65, 269-42, 268-15, 268-35, 268-36, 267-8, 265-10, 265-11, 265-21, 265-23, 265-46, 261-8, 260-19, 260-33, 257-45, 247-19, 247-25, 243-27, 239-25, 229-16. Checked: ai-maestro marketplaces are github `owner/repo` sources added by name (element-management-service.ts:761, 5964; role-plugin-service.ts:990), no sparse/git-subdir/url/command sources, no `strictKnownMarketplaces`. Behavioural note only for 2.1.280-84 and 2.1.247-25: a marketplace name imitating a reserved one or with control characters is now refused; ai-maestro's names come from lib/ecosystem-constants.ts.
4. Interactive `/plugin` dialog or VSCode only (ai-maestro installs through the CLI subprocess, not the dialog): v2.1.287-98, 286-38, 286-74, 285-106, 285-122, 285-128, 285-129, 284-72, 284-85, 281-127, 277-33, 275-5, 275-61, 261-61, 268-75, 280-88.
   - v2.1.268-56 (`/plugin` changes apply on menu close, no `/reload-plugins`): ? INFERRED not applicable. The menu path only; ai-maestro installs via CLI subprocess and then sends `/reload-plugins` over tmux (lib/agent-commands.ts:51-53), which is still required. Not a removable workaround.
5. Features ai-maestro does not use (grep miss, searched terms in the evidence section): v2.1.283-7 (stream-json `plugin_errors`), 283-71 and 269-1 (`plugin eval`), 271-6 and 238-2/238-3 (`--accept-command`, `headersHelper`: no `-y`/prompt-gated installs in ai-maestro, no headersHelper marketplace), 265-2 (folder of plugins for `--plugin-dir`: agent-plugin.sh:561-572 passes one dir per plugin), 243-28 (LSP), 243-27 (`--plugin-dir` dependency marketplace field; ai-maestro's own dependency-tag logic is lib/dependency-plugins.ts, not checked in depth), 229-4 (marketplace `command` sources), 239-4 (`@synced`), 286-25, 269-41, 260-6, 283-9, 284-35 (claude.ai/cloud/managed-settings/gateway only), 259-33 and 243-43 (`/install-github-app`, native binary size), 281-175, 269-94, 280-107, 275-44 (Claude Tag, ListPlugins).
6. Workaround search, for completeness: lib/claude-plugin-list.ts:1-12 documents that settings.local.json can say "enabled" while the plugin is not installed. The only related fix is v2.1.284-36 (a failed first install with an unmet dependency range no longer leaves the plugin enabled and recorded). It covers one cause of that state only, so the `plugin list --json` ground-truth check stays. REMOVE-WORKAROUND not warranted. ✓ VERIFIED.

## Addendum answers
1. quicksilver exit code: 0 (single run). Bullets dropped by the filter: 9 of 116.
2. ADOPT item minimum version and repo: see the ADOPT entry (>= 2.1.283; plugin repos and the marketplace repo, not ai-maestro).
3. tmux keystrokes and terminal-screen parsing: checked. Only touch points are `/reload-plugins` injection (agent-commands.ts:51; unaffected) and the opt-in Claude Mods (DEFER above, ? INFERRED because I did not read the frame parsers' rules).
