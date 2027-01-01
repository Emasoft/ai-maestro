# Governance Verification — gov-element-mgmt

**Scope:** Verify `services/element-management-service.ts` is the SOLE mutation
gateway for agent/plugin/title state, and that it correctly enforces **R18**
(ChangeClient plugin continuity), **R9.13** (mandatory role-plugin), and **R17**
(mandatory core plugin).

**Repo:** ~/ai-maestro · **Branch:** governance-rules
**Constitution:** docs/GOVERNANCE-RULES.md (R9.13 L469, R11.12 L503, R17 L623-665, R18 L700-711)
**Method:** READ-ONLY. Every claim grounded in code read at file:line and re-verified.

---

## Verdict summary

| Area | Verdict | Severity | Owner |
|---|---|---|---|
| ChangeClient R18.2 snapshot-before-uninstall | compliant | — | ai-maestro |
| ChangeClient R18.3/R18.3d native-first resolution | compliant | — | ai-maestro |
| ChangeClient R18.3b X→Claude lossy refusal | compliant | — | ai-maestro |
| ChangeClient R18.4 abort-before-uninstall (conversion-plan stage) | compliant | — | ai-maestro |
| ChangeClient R18.4 "no partial state" on **install-time** failure (G08) | **partial** | **MEDIUM** | ai-maestro |
| CreateAgent R9.13 default-AUTONOMOUS + rollback | compliant | — | ai-maestro |
| ChangeTitle R9.13 Gate 3 / Gate 15 denial when no plugin resolvable | compliant | — | ai-maestro |
| ChangeTitle R9.13 enforcement when role-plugin **install fails** (G16) | **gap** | **HIGH** | ai-maestro |
| `registerAgent` (POST /api/agents/register) bypasses CreateAgent AIO; no R9.13/R17 install | **gap** | **HIGH** | ai-maestro |
| Sole-gateway: direct `enabledPlugins`/registry writes elsewhere | compliant (below-AIO-line cleanup + routed dispatch) | INFO | ai-maestro |
| wakeAgent R17 core-plugin gate (mitigation) | compliant | — | ai-maestro |
| wake-route R9.13 gate is flag-based (`roleMissing`), not presence-based | partial (design limit) | LOW | ai-maestro |

**Hot findings (gap|partial AND CRITICAL|HIGH): 3**

---

## What is CORRECT (verified)

### ChangeClient (R18) — the core flow is sound
`ChangeClient` (L5092-5483) implements R18 well:
- **G05 (L5143-5182)** snapshots ALL installed plugins (role + normal, enabled+disabled) BEFORE any uninstall (R18.2). R17 safety net adds `ai-maestro-plugin` if the scan missed it (L5174-5180).
- **G06 (L5184-5302)** builds a conversion plan for EVERY plugin via `findBestSource` in strict R18.3d order: native cache → compatible role-plugins marketplace → previously-emitted custom → emit-from-IR → fresh conversion (L5220-5253). It **aborts before any uninstall** if any plugin can't be resolved (L5297-5300) — this is R18.4's primary guarantee.
- **R18.3b** is enforced: when target is `claude` and no canonical Claude source exists, it refuses the lossy conversion and returns (L5274-5278).
- **G07 (L5304-5369)** only runs AFTER all plans are ready (R18.4), with belt-and-braces `settings.local.json` strip for the Claude path (L5336-5364).
- **G08 (L5371-5454)** installs converted plugins, with Claude settings write-back fallback (L5423-5452).

### CreateAgent (R9.13) — default-AUTONOMOUS + rollback
`CreateAgent` (L6393) never persists a zero-role agent:
- If a `governanceTitle` is given → routed through `ChangeTitle`; on failure the half-created agent is rolled back via `deleteAgent` and the op aborts (L6815-6827).
- If **no** title is given → defaults to AUTONOMOUS via `ChangeTitle('autonomous')` (R9.13 fallback, L6832-6854), rolling back on failure.
- G03/G03-ENFORCE/G03-SAFETY/G03-OVERLAP (L6666-6756) keep workdir under `~/agents/` with traversal-neutralized path checks — strong.

### ChangeTitle (R9.13) — denial when no plugin is *resolvable*
- Gate 3 (L2046-2052) DENIES when no compatible role-plugin exists for the title on any client.
- Gate 15 (L2662-2668) is a defence-in-depth HARD REJECT for the same condition.
- Gate 1 normalizes `null → 'autonomous'` (L1961-1974) closing the old "null = skip plugin" regression.

### Sole-gateway holds for the mutation path
- `updateAgentById` (agents-core-service L725) is a pure router that dispatches title/client/name/folder/plugin changes to the Change* AIO functions (L842-897+).
- `POST /api/agents` → `CreateAgent` (route L97). `POST /api/agents/role-plugins/install` → `ChangePlugin` (route L68/L122). `app/api/settings/marketplaces/route.ts` enable/disable/install/uninstall all dispatch through `ChangePlugin` via `dispatchUserPluginAction` (L871-913). Direct `enabledPlugins` writes there (L981/1037/1133/1595) are documented **below-AIO-line** stale-cache/belt-and-braces cleanup on USER-scope `settings.json`, not the primary reconciliation.
- `auto-update-service` routes through `ChangePlugin` (L282-286) — R17.18-compliant (no background loop mutating state directly).
- `wakeAgent` R17 gate (L1870-1961) installs `ai-maestro-plugin` via `InstallElement` and REJECTS the wake (`role_missing_core`, 400) if it fails — strong R17 enforcement at the wake boundary.

---

## GAPS (verified, exploitable)

### [HIGH] ChangeTitle G16 swallows role-plugin install failure → persists a role-less titled agent (R9.13)
`ChangeTitle` writes `governanceTitle` to the registry at **Gate 14** (verified on disk, L2355-2394) BEFORE the role-plugin is installed at **Gate 16**. Gate 16's install is wrapped in try/catch whose failure handler is **WARN-only** — it neither fails the pipeline nor rolls back the title:
- Claude path: `installPluginLocally(...)` throws on CLI failure (`installPluginLocally` L1387-1390), but G16 catches it as `G16: WARN — Failed to install` (L2724-2727) and continues.
- Non-Claude path: adapter-install failure is also WARN-only (L2710, L2716).

Downstream gates do not compensate:
- **Gate 17** (L2778-2816) only acts on `>1` plugins or a name MISMATCH. A ZERO-plugin outcome hits the silent `else` ("Plugin state consistent (0 role-plugin(s))", L2805-2806).
- **Gate 22** (L2874-2908) verifies ONLY the title field on disk, NOT role-plugin presence.

Result: when the plugin install fails at runtime (CLI/network/PATH error in the server child process — a real, documented failure mode, cf. the ChangeClient G08b write-back fallback that exists specifically because `claude plugin install` can silently no-op), `ChangeTitle` returns `success:true` with `governanceTitle=member` (or any team title) and **no role-plugin installed**. R9.13 states the op "MUST reject any desired state that would leave an agent with zero role-plugins." Gate 3/15 only cover "no plugin *exists*"; they do NOT cover "plugin exists but *install failed*."
`roleMissing` is NOT set on this path, so the wake-route R9.13 gate (wake/route.ts L40) will NOT catch it — the role-less agent wakes normally (with only the core plugin from the R17 wake gate).

### [HIGH] registerAgent bypasses the CreateAgent AIO; installs neither core plugin (R17.7) nor role-plugin (R9.13)
`registerAgent` (agents-core-service L1048), reachable via `POST /api/agents/register` (route L26) and the headless router (L841), creates a registry entry by calling the **raw** `createAgent()` registry primitive (L1125-1135) and writing `~/.aimaestro/agents/<id>.json` directly (L1174) — NOT the `CreateAgent` element-management AIO. It contains NO call to `ChangeTitle`, `InstallElement`, `installPluginLocally`, or any role-plugin / core-plugin install. `createAgent` (lib/agent-registry L458) only writes the registry record (sets `role:'autonomous'` as a registry string but installs nothing).
R9.13 (L469) and R11.12 (L503) explicitly name `RegisterAgentFromSession` as a boundary that MUST reject zero-role agents; R17.7 (L633) requires the core plugin be installed before the agent is "fully registered." This path satisfies neither.
**Mitigation (partial):** the new-agent-from-session branch is system-owner-gated (L1086-1089), and the `createAgent({createSession:true})` it calls will, on first wake, hit the `wakeAgent` R17 gate and gain the **core** plugin — but still **no role-plugin** (the wake gate installs only `ai-maestro-plugin`; the wake R9.13 gate is flag-based and `roleMissing` is never set here). So R17 self-heals on wake, R9.13 does not.
This also contradicts the CLAUDE.md "element-management-service is the SOLE mutation gateway — no other code may directly write the registry" invariant.

### [MEDIUM] ChangeClient G08 install-time failure leaves partial plugin state (R18.4 "no partial state")
R18.4 (L710): "If ANY plugin fails to convert, the entire ChangeClient operation MUST abort BEFORE touching the agent directory — no partial state is allowed." The **conversion-plan** stage (G06) honors this (aborts before uninstall). But an **install-time** failure is handled differently: G07 (L5304-5369) has already uninstalled ALL old-client plugins; if G08 (L5385-5417) then fails installing plugin N, it returns an error (L5413-5415) leaving plugins 1..N-1 installed in the new client and every old-client plugin already gone — and there is **no rollback / no reinstall-of-old** between L5412 and the return (verified: only catch/JSON-parse blocks, no restore logic). The agent is left in a mixed/partial state with `program` still pointing at the old client (G09 not reached). Narrower than the conversion case R18.4 targets, but it does violate "no partial state."

---

## Notes / lower-severity

- **[LOW] wake-route R9.13 gate is flag-based, not presence-based.** wake/route.ts L40 refuses wake only when `agent.roleMissing===true`. That flag is set by `ChangePlugin` PG04 (element-management L1166-1171) on an uninstall that leaves an agent role-less — but NOT by the two gap paths above. A presence-based check ("does the agent's settings.local.json contain a role-plugin compatible with its title?") would catch all drift, not just ChangePlugin-induced drift.
- **[INFO] Below-AIO-line direct settings writes** in `app/api/settings/marketplaces/route.ts` (L981/1037/1133/1595) and `handleDisableAll` (L1391, `claude plugin disable --all` shell-out) are USER-scope `settings.json` operations, documented as deliberate exceptions, with the actual reconciliation routed through `ChangePlugin`/`DeleteMarketplace`. Acceptable, but they are technically a second writer of `enabledPlugins`; a future `ChangePluginsBulk` AIO is the right migration target (already noted in-code).
- **importAgent** (agents-transfer-service L592) restores the full agent directory from the ZIP export (including `.claude/settings.local.json` with the original role-plugin), so the import path preserves R9.13 from the export — acceptable.
