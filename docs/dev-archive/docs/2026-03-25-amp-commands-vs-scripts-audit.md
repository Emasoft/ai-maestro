# AMP Slash Commands vs PATH Scripts Audit

**Date:** 2026-03-25
**Auditor:** Orchestrator

## Summary

All 12 AMP slash command files in `plugin/plugins/ai-maestro/commands/amp-*.md` use **plugin-relative paths** (`scripts/amp-*.sh "$@"`), NOT absolute `~/.local/bin/` paths. This is correct behavior -- Claude Code resolves plugin command implementations relative to the plugin's own `scripts/` directory.

**No conflicts found.** The two systems are complementary:
- **Slash commands** (`/amp-*`) are Claude Code plugin commands that invoke `scripts/amp-*.sh` from the plugin directory
- **PATH scripts** (`~/.local/bin/amp-*.sh`) are standalone bash scripts installed by `install-messaging.sh` for use outside Claude Code (in hooks, cron, other scripts, manual terminal use)

Both reference the same underlying scripts -- `install-messaging.sh` copies from `plugin/plugins/ai-maestro/scripts/` to `~/.local/bin/`.

## Per-Command Breakdown

| # | Command File | Implementation Reference | Script Exists in Plugin? | Notes |
|---|---|---|---|---|
| 1 | `amp-delete.md` | `scripts/amp-delete.sh "$@"` | YES | OK |
| 2 | `amp-download.md` | `scripts/amp-download.sh "$@"` | YES | OK |
| 3 | `amp-fetch.md` | `scripts/amp-fetch.sh "$@"` | YES | OK |
| 4 | `amp-identity.md` | `scripts/amp-identity.sh "$@"` | YES | OK |
| 5 | `amp-inbox.md` | `scripts/amp-inbox.sh "$@"` | YES | OK |
| 6 | `amp-init.md` | `scripts/amp-init.sh "$@"` | YES | OK |
| 7 | `amp-read.md` | `scripts/amp-read.sh "$@"` | YES | OK |
| 8 | `amp-register.md` | `scripts/amp-register.sh "$@"` | YES | OK |
| 9 | `amp-reply.md` | `scripts/amp-reply.sh "$@"` | YES | OK |
| 10 | `amp-send.md` | `scripts/amp-send.sh "$@"` | YES | OK |
| 11 | `amp-status.md` | `scripts/amp-status.sh "$@"` | YES | OK |
| 12 | `amp-statusline.md` | No `scripts/` reference (describes `amp-statusline.sh --install/--uninstall/--test` usage) | YES (`scripts/amp-statusline.sh`) | Different pattern -- documentation-only, no Implementation section with script exec |

## Observations

### 1. amp-statusline.md is different from the other 11
- The other 11 commands all have an `## Implementation` section with `scripts/amp-*.sh "$@"`
- `amp-statusline.md` describes bash usage (`amp-statusline.sh --install`) but does NOT have the standard `## Implementation` section
- The script `amp-statusline.sh` exists in the plugin's `scripts/` dir, so this may just be a documentation style difference (statusline is a setup tool, not a per-message command)

### 2. Extra scripts without commands
Two scripts in `plugin/plugins/ai-maestro/scripts/` have no corresponding slash command:
- `amp-security.sh` -- no `/amp-security` command
- `amp-helper.sh` -- no `/amp-helper` command (likely a shared library, not a user-facing command)

### 3. No conflicts with PATH scripts
The `install-messaging.sh` installer copies scripts from the plugin's `scripts/` directory to `~/.local/bin/`. The slash commands reference the plugin-local copies. Both point to identical code. No naming collision, no behavioral divergence.

## Verdict

**ALL CLEAR.** No conflicts between slash commands and PATH scripts. The architecture is sound: commands delegate to plugin-relative scripts, and the same scripts are also installed globally for non-Claude-Code use.
