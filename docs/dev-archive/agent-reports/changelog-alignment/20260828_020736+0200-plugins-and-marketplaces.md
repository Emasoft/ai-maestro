# Claude Code plugin/marketplace changelog alignment — ai-maestro

Scope: does ai-maestro shell out to `claude plugin ...`, touch `~/.claude/plugins/*.json`,
or work around any of the 8 listed upstream fixes? Read-only scout.

## 1. `claude plugin ...` call sites / `~/.claude/plugins/*.json` touch points

Production (non-test) hits, grouped:

- **Shell scripts** (install/update/uninstall): `install.sh:1081-1097`, `install-messaging.sh:898,1151`,
  `update-aimaestro.sh:259-260`, `update-messaging.sh:65-66`, `verify-installation.sh:108`,
  `scripts/bump-version.sh:230`, `scripts/agent-plugin.sh` (multiple), `scripts/aimaestro-plugins.sh`.
- **Server/TS runtime** (the actual mutation path): `services/element-management-service.ts`
  (`ChangePlugin`/`RefreshAllMarketplaces` — install/uninstall/enable/disable/update/marketplace-add/
  marketplace-update, e.g. :4799-4820 update, :5536 argless `marketplace update`),
  `services/auto-update-service.ts` (spawns `claude plugin update <name>@<mkt> --scope <scope>` per
  outdated plugin, :14,238,782,892), `lib/fleet-plugins-update.ts` (per-project fleet update runner,
  :186), `services/role-plugin-service.ts`, `services/plugin-storage-service.ts`.
- **`~/.claude/plugins/known_marketplaces.json` readers**: `lib/marketplace-skills.ts:41,68-75`
  (read-only, catches parse errors and logs), `app/api/settings/marketplaces/route.ts:903-936`
  (read-only CLI-name resolver, catches parse errors), `scripts/agent-core.sh:736`
  (`remove_from_known_marketplaces` — hand-edits the file directly, with backup, as part of
  agent deletion, not a workaround for any listed bug).
- **`~/.claude/plugins/cache/`**: `app/api/settings/marketplaces/route.ts:1243-1262` (belt-and-braces
  recursive delete of per-plugin cache dirs on marketplace removal — validates the name against
  `MARKETPLACE_NAME_RE` first for path-traversal safety, independent security control, not a
  workaround), `lib/cache-prune.ts` (absorbed cache-pruning lane — prunes OLD version dirs of a
  plugin to bound cache size; legitimate GC, not a dedup-corruption workaround).

## 2. Fully-qualified `name@marketplace` passed to `claude plugin update`?

**Yes, always.** `services/element-management-service.ts:4799-4826` builds `pluginKey =
${desired.name}@${desired.marketplace}` and passes that single positional to `update` (there's a
long in-code comment recording a 2026-08-06 incident, TRDD-PE54D95Q, where a *second* positional
for marketplace was mistakenly added and broke every update 100%; fixed by reverting to the single
`name@marketplace` form). `scripts/bump-version.sh:230` and
`tests/governance/r17-r11-core-plugin-binding.test.ts:746-776` pin the same shape:
`claude plugin update ai-maestro-plugin@ai-maestro-plugins`. `services/auto-update-service.ts`
and `lib/fleet-plugins-update.ts:186` follow the same convention.

Verdict: **OPPORTUNITY, not a break.** The bare-name fix means a plain `<name>` would now also
work, but nothing here depends on it — the fully-qualified form was already required (install
demonstrably fails without the marketplace context) and stays correct. No change needed.

## 3. Workarounds for now-FIXED upstream bugs (candidates for deletion)

None found for any of the 5 FIXED items:

- **BOM stripping**: `grep -rn "BOM|﻿|0xFEFF"` across `.ts`/`.mjs`/`.js` (excl. tests) — **zero
  hits**. No plugin.json BOM-strip workaround exists.
- **`metadata.pluginRoot`**: zero hits for `metadata.pluginRoot`/marketplace `pluginRoot` field
  anywhere. `lib/converter/marketplace-emitters.ts:9-19` documents the app's own marketplace
  manifests always use relative `./plugin-name` sources resolved from the marketplace root — i.e.
  the app never needed `pluginRoot` because it always colocates plugin dirs under the marketplace
  root it emits. Not a workaround; nothing to delete.
- **`skills/*/SKILL.md` undercounted by `/reload-plugins`**: no hand-rolled skill-counting logic
  found in `services/role-plugin-service.ts`, `services/element-management-service.ts`,
  `lib/agent-invariants.ts`, or the element-inventory ledger — the app relies on the CLI's own
  `/reload-plugins` output / the agent's own session introspection, not a re-implementation. Nothing
  to delete.
- **Duplicate SHA-named cache dirs for the same plugin**: `lib/cache-prune.ts` prunes *old version*
  directories (legitimate GC of superseded semver versions, guarded by a live-session cutoff) — this
  is a different concern from the fixed dedup bug (same-version duplicate SHA dirs) and is not a
  workaround for it. No SHA-keyed dedup logic exists anywhere in the repo.
- **`claude plugin install` exiting silently on empty/corrupted `known_marketplaces.json`**: no
  retry-loop, no pre-flight repair of `known_marketplaces.json` before install calls in
  `install.sh`/`install-messaging.sh`/`element-management-service.ts`. Nothing to delete.

Verdict: **0 deletable workarounds.** The repo never worked around any of these 5 bugs — either
because it never hit them (BOM, pluginRoot, dedup-cache, silent-exit) or because it delegates the
affected surface to the CLI itself rather than re-implementing it (skill counting).

## 4. `metadata.pluginRoot` / bare-source-resolves-relative-to-repo-root assumption

Not used, not assumed (see #3). The app's marketplace emitters always write `./<name>` sources
resolved from the marketplace root by design (`lib/converter/marketplace-emitters.ts:9-19`), so it
never depended on the pre-fix no-op behavior or needs the new field. Filed as **OPPORTUNITY** only
if a future marketplace layout wants plugin dirs decoupled from the marketplace repo root.

## 5. Marketplace name validation / trusting marketplace-supplied text on render

The repo already validates marketplace **names it constructs** for filesystem path-traversal
safety, independently of the upstream hardening:
- `services/plugin-builder-service.ts:237-243` `validateMarketplaceName()` — rejects `..` and
  non-safe-path-segment names before using them in path construction.
- `app/api/settings/marketplaces/route.ts:1250-1262` — re-validates every cache-cleanup name
  candidate against `MARKETPLACE_NAME_RE` (explicitly noting the ADD path already rejects unsafe
  names, and re-checking asymmetric DELETE-side inputs — `join(CACHE_DIR, '../../Documents')`-style
  traversal is called out by name in the comment).

This is a **different threat model** (path traversal via names *this app* builds) than the
changelog's fix (rejecting control/invisible characters in a marketplace *someone else published*,
and escape-safe `/plugin` rendering) — complementary, not superseded. No component reads and
re-renders arbitrary remote marketplace `name`/`description` fields through `dangerouslySetInnerHTML`
or similar (checked `components/settings/*`, `components/agent-profile/*` — the only
`dangerouslySetInnerHTML` hits are `JanitorReportSection.tsx` and `PseudoTerminal.tsx`, unrelated to
marketplace metadata; API routes return JSON consumed by React, which escapes by default).
**No action needed.**

## 6. `headersHelper` opportunity / private marketplaces

**No marketplace registered by this repo is private/authenticated.** Every marketplace add call
(`install.sh:1081-1097`) targets public GitHub repos (`Emasoft/ai-maestro-plugins`,
`Emasoft/emasoft-plugins`, `anthropic/claude-plugins-official`,
`agentika-labs/agentika-plugins-marketplace`). No `headersHelper`, no token-minting command, no
authenticated-catalog code found anywhere in the repo (`grep headersHelper` — zero hits).

Verdict: **OPPORTUNITY only**, and only if/when a private marketplace is ever registered
(`GITHUB_TOKEN`-gated org repo, etc.) — `headersHelper` would then be the sanctioned way to mint
short-lived auth headers instead of hand-rolling one.

## Summary

| # | Item | Verdict |
|---|---|---|
| 1 | call-site inventory | done — see above |
| 2 | fully-qualified `name@marketplace` to `update` | already used everywhere — OPPORTUNITY only |
| 3 | workarounds for FIXED bugs | **0 found** — nothing to delete |
| 4 | `metadata.pluginRoot` / relative-source assumption | not used — OPPORTUNITY only |
| 5 | marketplace name validation / render trust | already guarded (different threat model) — no action |
| 6 | `headersHelper` for private marketplaces | not applicable today — OPPORTUNITY only |

**Totals: 0 wrong, 0 deletable workarounds, 3 opportunities (items 2, 4, 6).**
