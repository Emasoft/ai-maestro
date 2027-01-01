# TRDD-ANYCPRTX — cross-client tldr-code+fastedit skill: approach decision

**Date:** 2026-07-01 12:52 +0200
**Scope:** make the unified tldr-code+fastedit skill (canonical Claude source at
`~/.claude/skills/tldr-code/SKILL.md`) available to agents on the 6 target CLI
clients — codex, gemini, opencode, github-copilot, kiro, kilocode. Claude is the
base (already done). aider + GUI/IDE clients are OUT.

## Recommendation (TL;DR)

**Approach B — static in-repo per-client variant files + an installer-driven
distribution step**, with a one-time *generation aid* from the existing emitters
for the 5 converter-supported clients. NOT Approach A (converter path at
agent-creation).

## What the code actually supports today (verified)

- **Converter emitters** (`lib/converter/emitters/index.ts`): `claude-code`,
  `codex`, `gemini`, `opencode`, `kiro` — **5**. No github-copilot, no kilocode.
- **Plugin adapters** (`lib/client-plugin-adapters/index.ts`): `claude`→claude-adapter,
  `codex`→codex-adapter, `gemini|opencode|kiro|aider`→element-adapter; everything
  else (incl. **copilot, kilocode**) → **null** (unsupported).
- **`ClientType`** (`lib/client-capabilities.ts`): `claude|codex|gemini|opencode|kiro|aider|unknown`.
  **copilot and kilocode are not client types at all.** `SUPPORTED_CLIENTS`
  excludes aider.
- **Per-client skill emit paths** (via `emitSkill`): claude `.claude/skills/<d>/SKILL.md`;
  codex `.agents/skills/<d>/SKILL.md` (argument-hint fm, `$ARG` body); gemini
  `.gemini/skills/<d>/SKILL.md` (strips ~11 fields; instructions→`GEMINI.md`);
  opencode `.opencode/skills/<d>/SKILL.md` (instructions→`AGENTS.md`); kiro
  `.kiro/skills/<d>/SKILL.md` (instructions→`.kiro/steering/`).
- **How a skill reaches a non-Claude agent:** only as part of an *installed
  plugin*. At CreateAgent/ChangeClient, `getAdapter(clientType).install(plugin,
  agentDir)` copies the pre-converted plugin's files into the AGENT'S working dir
  (`<agentDir>/.{client}/…`) + a per-agent uninstall manifest. The core
  `ai-maestro-plugin` is the plugin installed to every agent.

## Why Approach A (converter path) is wrong here

1. **Requires the skill to live in an installed plugin.** The converter/adapter
   only ever moves skills that are part of a `StoredPlugin`. The only plugin
   installed to every agent is `ai-maestro-plugin` — a **separate repo** (cannot
   be edited from the ai-maestro app repo per the cross-project rule). A new
   dedicated plugin is also a marketplace/repo artifact, not an in-repo change.
2. **copilot + kilocode are unreachable.** They have no `ClientType`, no emitter,
   no adapter. Covering them via A means building **two full new client
   integrations** (ClientType + capabilities + detect + emitter + parser + adapter
   + provider-id maps + round-trip tests) — a massive NPT the user did not ask for
   (they asked to author skill variants, not to onboard 2 new first-class clients).
3. **Higher runtime coupling** — ties the skill to the agent-creation pipeline;
   the user explicitly wants "shippable + low runtime coupling."

## Why Approach B fits

- **Fully in-repo.** Variant source + a distribution step live in the ai-maestro
  repo. No separate-repo edit, no new marketplace plugin.
- **Covers all 6 incl. copilot/kilocode** with plain files — no converter/adapter
  /ClientType work.
- **Low coupling.** A static, idempotent, fail-soft distribution step (natural
  home: the ZFHY7UGU installer `scripts/install-code-analysis-tooling.sh`).
- **DRY-at-generation:** for the 5 converter-supported clients, the variant can be
  GENERATED once via the emitter (correct frontmatter-strip + path) and committed
  as static source; only copilot + kilocode are hand-authored (no emitter).

## Concrete file list to implement (Approach B)

Create (source variants, in-repo):
- `scripts/code-analysis-skill/claude/SKILL.md` (+ `references/`) — canonical, from `~/.claude/skills/tldr-code/`
- `scripts/code-analysis-skill/codex/SKILL.md`
- `scripts/code-analysis-skill/gemini/SKILL.md`
- `scripts/code-analysis-skill/opencode/SKILL.md`
- `scripts/code-analysis-skill/kiro/SKILL.md`
- `scripts/code-analysis-skill/copilot/copilot-instructions.md`  (hand-authored)
- `scripts/code-analysis-skill/kilocode/rules/tldr-code.md`      (hand-authored)
- `scripts/distribute-code-analysis-skill.sh` (new) — idempotent/fail-soft; drops
  each client's variant into the right location (per-agent-dir under
  `~/agents/*/.{client}/…` for each agent's detected client, and/or the client's
  global config where one exists).

Modify:
- `scripts/install-code-analysis-tooling.sh` — invoke the distribution step.
- `docs/REQUIREMENTS.md` + `CLAUDE.md` — note the cross-client skill variants.
- (Optional, raises coupling — defer) `services/element-management-service.ts`
  CreateAgent — inject the variant for the agent's client at creation.

## Biggest risk

Per-client **skill-load LOCATION + format** correctness — the emitters give the
per-*project* `.{client}/skills/` paths, but "available to EVERY agent of a
client" wants per-agent-dir injection (mirror the adapter into each
`~/agents/<name>/.{client}/…`) or a client global dir. copilot
(`.github/copilot-instructions.md`) and kilocode (`.kilocode/rules/`) are
agent-dir-scoped, not global, so per-agent-dir delivery is the consistent model.
Verify each client's exact load path against its docs before shipping; generate
the 5 converter-client variants via the emitter to eliminate format drift.

## Notes / future options

- A later DRY migration to Approach A for the 5 converter clients is possible IF
  the skill is added to `ai-maestro-plugin` (separate-repo PR) — out of ANYCPRTX
  scope; record as a future option, not a blocker.
- Making copilot/kilocode first-class ai-maestro `ClientType`s is a large separate
  feature; Approach B deliberately sidesteps it.
