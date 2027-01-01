# Plugin Repos Status Report — 2026-03-31

## Summary

| # | Repo | Is Fork? | Upstream Exists? | Sync Status | `.agent.toml` | `compatible-titles` |
|---|------|----------|-----------------|-------------|---------------|-------------------|
| 1 | Emasoft/ai-maestro-architect-agent | No (original) | No 23blocks-OS upstream | N/A | YES (`ai-maestro-architect-agent.agent.toml`) | `["ARCHITECT"]` |
| 2 | Emasoft/ai-maestro-assistant-manager-agent | No (original) | No 23blocks-OS upstream | N/A | YES (`ai-maestro-assistant-manager-agent.agent.toml`) | `["MANAGER"]` |
| 3 | Emasoft/ai-maestro-chief-of-staff | No (original) | No 23blocks-OS upstream | N/A | YES (`ai-maestro-chief-of-staff.agent.toml`) | `["CHIEF-OF-STAFF"]` |
| 4 | Emasoft/ai-maestro-integrator-agent | No (original) | No 23blocks-OS upstream | N/A | YES (`ai-maestro-integrator-agent.agent.toml`) | `["INTEGRATOR"]` |
| 5 | Emasoft/ai-maestro-orchestrator-agent | No (original) | No 23blocks-OS upstream | N/A | YES (`ai-maestro-orchestrator-agent.agent.toml`) | `["ORCHESTRATOR"]` |
| 6 | Emasoft/ai-maestro-programmer-agent | No (original) | No 23blocks-OS upstream | N/A | YES (`ai-maestro-programmer-agent.agent.toml`) | `["MEMBER"]` |
| 7 | Emasoft/ai-maestro-plugins | **YES** (fork of 23blocks-OS) | **YES** (23blocks-OS/ai-maestro-plugins) | **3 ahead, 13 behind** | No | N/A |
| 8 | Emasoft/ai-maestro-plugin | No (original) | No 23blocks-OS upstream | N/A | No | N/A |

---

## Detailed Findings

### 1. Emasoft/ai-maestro-architect-agent

- **Type**: Original Emasoft repo (NOT a fork)
- **Default branch**: `main`
- **Other branches**: `feature/project-script-references`
- **Latest commit**: `d153e47` — feat: add compatible-titles and compatible-clients to agent profile
- **TOML file**: `ai-maestro-architect-agent.agent.toml`
- **compatible-titles**: `["ARCHITECT"]`
- **compatible-clients**: `["claude-code"]`
- **Last updated**: 2026-03-29

### 2. Emasoft/ai-maestro-assistant-manager-agent

- **Type**: Original Emasoft repo (NOT a fork)
- **Default branch**: `main`
- **Other branches**: `feature/project-script-references`
- **Latest commit**: `6a3f4d1` — feat: add compatible-titles and compatible-clients to agent profile
- **TOML file**: `ai-maestro-assistant-manager-agent.agent.toml`
- **compatible-titles**: `["MANAGER"]`
- **compatible-clients**: `["claude-code"]`
- **Last updated**: 2026-03-29

### 3. Emasoft/ai-maestro-chief-of-staff

- **Type**: Original Emasoft repo (NOT a fork)
- **Default branch**: `main`
- **Other branches**: `feature/ai-maestro-compliance`, `feature/project-script-references`
- **Latest commit**: `ba8e5d9` — feat: add compatible-titles and compatible-clients to agent profile
- **TOML file**: `ai-maestro-chief-of-staff.agent.toml`
- **compatible-titles**: `["CHIEF-OF-STAFF"]`
- **compatible-clients**: `["claude-code"]`
- **Last updated**: 2026-03-29
- **Note**: Most detailed TOML of all 6 — includes persona, capabilities, hooks, dependencies sections

### 4. Emasoft/ai-maestro-integrator-agent

- **Type**: Original Emasoft repo (NOT a fork)
- **Default branch**: `main`
- **Other branches**: `feature/project-script-references`
- **Latest commit**: `11c3ccd` — feat: add compatible-titles and compatible-clients to agent profile
- **TOML file**: `ai-maestro-integrator-agent.agent.toml`
- **compatible-titles**: `["INTEGRATOR"]`
- **compatible-clients**: `["claude-code"]`
- **Last updated**: 2026-03-29

### 5. Emasoft/ai-maestro-orchestrator-agent

- **Type**: Original Emasoft repo (NOT a fork)
- **Default branch**: `main`
- **Other branches**: `feature/project-script-references`
- **Latest commit**: `cb7c54f` — feat: add compatible-titles and compatible-clients to agent profile
- **TOML file**: `ai-maestro-orchestrator-agent.agent.toml`
- **compatible-titles**: `["ORCHESTRATOR"]`
- **compatible-clients**: `["claude-code"]`
- **Last updated**: 2026-03-29
- **Note**: Smallest TOML — only `[agent]` and `[agent.role]` sections

### 6. Emasoft/ai-maestro-programmer-agent

- **Type**: Original Emasoft repo (NOT a fork)
- **Default branch**: `main`
- **Other branches**: `feature/project-script-references`
- **Latest commit**: `3296a9c` — feat: add compatible-titles and compatible-clients to agent profile
- **TOML file**: `ai-maestro-programmer-agent.agent.toml`
- **compatible-titles**: `["MEMBER"]`
- **compatible-clients**: `["claude-code"]`
- **Last updated**: 2026-03-29

### 7. Emasoft/ai-maestro-plugins (FORK — NEEDS SYNC)

- **Type**: Fork of `23blocks-OS/ai-maestro-plugins`
- **Default branch**: `main`
- **Fork branches**: `feat/add-role-plugins`, `feat/manifest-only-marketplace`, `fix/aim-222-skills-scripts`, `fix/auto-trust-and-verification-fixes`
- **Sync status**: **3 commits ahead, 13 commits behind upstream**
- **No `.agent.toml`** (this is a marketplace, not a role-plugin)

**Fork-only commits (3 ahead):**
```
6c001fb fix: marketplace manifest source format for Claude CLI compatibility
dccab9d feat: add 6 default role-plugins to marketplace listing
5a18de6 build: update plugin from sources [skip ci]
```

**Upstream-only commits (13 behind):**
```
ab6fb59 fix: rebuild plugin with AMP v0.1.3 upstream fixes (#20)
0711f1c Merge pull request #19 feat/aid-v0.2.0-independent
6c4ca2a feat: rebuild plugin with AID v0.2.0 (independent from AMP)
738024e Merge pull request #18 docs/readme-source-origins
2614aa0 docs: add Source column to skills table showing upstream repos
4ea7721 Merge pull request #17 feat/add-agent-identity
582bde1 feat: add Agent Identity (AID) to plugin build
4b6a138 Merge pull request #16 fix/revert-submodule-use-build
6d8d07a fix: revert submodule, use build-plugin.sh for AMP sync
c46bca2 Merge pull request #15 fix/amp-submodule-chain
476daca fix: add agentmessaging/claude-plugin as submodule, sync AMP scripts to v0.1.3
8803095 Merge pull request #14 fix/amp-case-normalize
e4fbfa9 fix: normalize agent names to lowercase in AMP CLI scripts
```

**Divergence summary**: The fork has 3 custom commits (marketplace manifest + role-plugin listing). The upstream has 13 newer commits adding AID v0.2.0 support, AMP v0.1.3 fixes, and agent name normalization. A merge is needed to bring the fork up to date while preserving the 3 fork-specific commits.

**Changed files in fork vs upstream (diff stat):**
```
.claude-plugin/marketplace.json | 126 +++++++++++++++++++++++++++++++---------
plugins/ai-maestro/README.md    |   2 +-
2 files changed, 101 insertions(+), 27 deletions(-)
```

### 8. Emasoft/ai-maestro-plugin (NOT a fork)

- **Type**: Original Emasoft repo (NOT a fork, no 23blocks-OS upstream exists)
- **Default branch**: `main`
- **No other branches**
- **Latest commit**: `9949888` — fix: shellcheck SC2015 in agent-core.sh
- **No `.agent.toml`** (this is the core AI Maestro plugin, not a role-plugin)
- **Contents**: scripts/ (34 items), skills/ (11 items), hooks/, .claude-plugin/

---

## Action Items

1. **Emasoft/ai-maestro-plugins**: Merge upstream (13 commits behind). Key additions: AID v0.2.0, AMP v0.1.3 fixes, agent name case normalization. May conflict on `marketplace.json`.
2. **All 6 role-plugin repos**: All have `compatible-titles` field — confirmed working. No upstream sync needed (they are originals, not forks).
3. **Emasoft/ai-maestro-plugin**: No upstream, no action needed. Independent core plugin.

## compatible-titles Summary

| Plugin | compatible-titles | compatible-clients |
|--------|------------------|--------------------|
| architect-agent | `["ARCHITECT"]` | `["claude-code"]` |
| assistant-manager-agent | `["MANAGER"]` | `["claude-code"]` |
| chief-of-staff | `["CHIEF-OF-STAFF"]` | `["claude-code"]` |
| integrator-agent | `["INTEGRATOR"]` | `["claude-code"]` |
| orchestrator-agent | `["ORCHESTRATOR"]` | `["claude-code"]` |
| programmer-agent | `["MEMBER"]` | `["claude-code"]` |
