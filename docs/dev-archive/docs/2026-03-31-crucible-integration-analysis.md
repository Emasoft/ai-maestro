# Crucible Integration Analysis

**Date:** 2026-03-31
**Repository:** https://github.com/sustinbebustin/crucible
**Author:** Austin Gomez
**Version:** 0.1.0
**License:** MIT
**First commit:** 2026-03-06 | **Latest commit:** 2026-03-09 (26 commits total)

---

## 1. What It Does

Crucible is a CLI tool that converts AI coding agent **skills** and **agent configs** between 7 different AI coding harnesses. It is a bidirectional converter — any supported format can be converted to any other supported format (7x7 = 42 conversion paths for both skills and agents).

### Supported Harnesses

| Harness | ID | Config Dir | Skills Dir | Agents Dir | Agents Format |
|---------|-----|-----------|-----------|-----------|---------------|
| Claude Code | `claude-code` | `.claude/` | `.claude/skills` | `.claude/agents` | markdown-yaml (`.md`) |
| OpenCode | `opencode` | `.opencode/` | `.opencode/skill` | `.opencode/agent` | markdown-yaml (`.md`) |
| Cursor | `cursor` | `.cursor/` | `.cursor/skills` | `.cursor/agents` | markdown-yaml (`.md`) |
| Gemini CLI | `gemini` | `.gemini/` | `.gemini/skills` | `.gemini/agents` | markdown-yaml (`.md`) |
| Codex | `codex` | `.codex/` | `.codex/skills` | `.codex/agents` | TOML (`.toml`) |
| GitHub Copilot | `agents` | `.agents/` | `.agents/skills` | `.github/agents` | markdown-yaml (`.agent.md`) |
| Kiro | `kiro` | `.kiro/` | `.kiro/skills` | `.kiro/agents` | JSON (`.json`) |

---

## 2. Architecture

### Language & Framework

- **Language:** Plain JavaScript (ESM modules), zero TypeScript
- **Runtime:** Bun (v1.3+) — required, not compatible with Node.js
- **Build step:** None — runs directly from source
- **Dependencies:** Only `smol-toml` (v1.6.0+) for TOML parsing/serialization
- **Test runner:** Bun's built-in test runner (`bun:test`)
- **CI:** GitHub Actions with `oven-sh/setup-bun@v2`

### Core Pipeline (3-Phase Architecture)

```
Source dir  -->  Parser  -->  IR  -->  Rewrite  -->  Emitter  -->  Target dir
```

1. **Parse** — Read the source harness's directory, extract config into an Intermediate Representation (IR)
2. **Rewrite** — Substitute harness-specific terms in the body text (model name, config file paths, ask instructions, arg placeholder syntax)
3. **Emit** — Write the IR to the target harness's native format

### Two Parallel Conversion Systems

The codebase has two independent conversion pipelines:

1. **Skills Pipeline** (`src/parsers/`, `src/emitters/`, `src/ir.js`, `src/convert.js`)
2. **Agents Pipeline** (`src/agents/parsers/`, `src/agents/emitters/`, `src/agents/ir.js`, `src/agents/convert.js`)

Each has its own IR schema, parser set, emitter set, and conversion orchestrator.

### File Structure

```
crucible/
├── bin/crucible           # Entry point (2 lines, imports cli.js)
├── src/
│   ├── cli.js             # CLI: interactive prompts, flags, setup command
│   ├── convert.js         # Skills conversion orchestrator
│   ├── registry.js        # Provider metadata registry (7 providers)
│   ├── ir.js              # Skills IR schema (createIR, validateIR)
│   ├── prompt.js          # Interactive TTY select prompts (raw ANSI)
│   ├── parsers/
│   │   ├── index.js       # Parser registry
│   │   ├── shared.js      # Shared: parseSkillsDir, parseArgumentHint, recoverArgsFromBody
│   │   ├── claude-code.js # Claude Code skills parser
│   │   ├── opencode.js    # OpenCode skills parser
│   │   ├── cursor.js      # Cursor skills parser
│   │   ├── gemini.js      # Gemini skills parser
│   │   ├── codex.js       # Codex skills parser
│   │   ├── agents.js      # Copilot skills parser
│   │   └── kiro.js        # Kiro skills parser
│   ├── emitters/
│   │   ├── index.js       # Emitter registry
│   │   ├── shared.js      # Shared: emitSkills, buildArgumentHint, transformBody*
│   │   ├── claude-code.js # Claude Code skills emitter
│   │   ├── opencode.js    # OpenCode skills emitter
│   │   ├── cursor.js      # Cursor skills emitter
│   │   ├── gemini.js      # Gemini skills emitter
│   │   ├── codex.js       # Codex skills emitter
│   │   ├── agents.js      # Copilot skills emitter
│   │   └── kiro.js        # Kiro skills emitter
│   ├── rewrite/
│   │   ├── args.js        # Arg placeholder syntax rewriting (mustache/dollar/collapsed)
│   │   └── body.js        # Body text rewriting (model name, config file, ask instruction)
│   ├── utils/
│   │   ├── frontmatter.js # YAML frontmatter parser/generator (custom, no deps)
│   │   ├── warnings.js    # Warning collector
│   │   └── fs.js          # ensureDir, cleanDir, writeFile, readFilesRecursive
│   └── agents/
│       ├── convert.js     # Agent conversion orchestrator
│       ├── ir.js          # Agent IR schema (createAgentIR, validateAgentIR)
│       ├── parsers/
│       │   ├── index.js   # Agent parser registry
│       │   ├── shared.js  # Shared: parseAgentsDir (markdown-yaml, json, toml dispatch)
│       │   ├── claude-code.js
│       │   ├── opencode.js
│       │   ├── cursor.js
│       │   ├── gemini.js
│       │   ├── codex.js
│       │   ├── copilot.js
│       │   └── kiro.js
│       └── emitters/
│           ├── index.js   # Agent emitter registry
│           ├── shared.js  # Shared: emitAgents, buildFilePath, buildContent
│           ├── claude-code.js
│           ├── opencode.js
│           ├── cursor.js
│           ├── gemini.js
│           ├── codex.js
│           ├── copilot.js
│           └── kiro.js
├── tests/                 # 26 test files, ~47K lines (many are generated fixtures)
├── package.json
├── bun.lock
├── LICENSE                # MIT
├── README.md
├── CONTRIBUTING.md
└── .github/workflows/ci.yml
```

**Total source:** 48 JS files, ~20.7K lines
**Total tests:** 26 JS files, ~47K lines (heavily fixture-driven)

---

## 3. Conversion Logic — Deep Dive

### 3a. Skills Intermediate Representation (IR)

The Skills IR (`src/ir.js`) captures the union of all fields across all providers:

```javascript
{
  name: string,          // Skill name (required)
  description: string,   // Short description
  userInvokable: bool,   // Whether user can invoke via slash command
  args: [                // Named arguments
    { name: string, description: string, required: boolean }
  ],
  license: string|null,  // License identifier
  compatibility: any,    // Provider-specific compatibility metadata
  metadata: any,         // Provider-specific metadata
  allowedTools: any,     // Tool restrictions (Claude Code/OpenCode only)
  body: string,          // The skill's instruction text
  references: [          // Reference files (from reference/ subdirectory)
    { path: string, content: string }
  ]
}
```

### 3b. Agent Intermediate Representation (IR)

The Agent IR (`src/agents/ir.js`) is richer, capturing agent config fields:

```javascript
{
  name: string,                // Agent name (required)
  description: string,         // Short description
  body: string,                // Agent instructions/prompt text
  model: string|null,          // Model identifier (NULLED during conversion — see below)
  temperature: number|null,    // Temperature setting
  reasoningEffort: string|null,// Reasoning effort level
  tools: string[]|null,        // Allowed tools list
  disallowedTools: string[]|null, // Disallowed tools list
  permissionMode: string|null, // Permission mode (plan, dontAsk, bypassPermissions)
  maxTurns: number|null,       // Max conversation turns
  timeoutMins: number|null,    // Timeout in minutes
  background: boolean,         // Run in background
  isolation: string|null,      // Isolation mode
  mcpServers: object|null,     // MCP server configuration
  skills: string[]|null,       // Attached skills
  hooks: object|null,          // Hook configuration
  memory: string|null,         // Memory configuration
  extras: object               // Provider-specific fields (preserved through roundtrip)
}
```

### 3c. Skills Parsing Strategy

All skills parsers follow the same pattern via `parseSkillsDir()`:

1. Scan `{skillsDir}/{name}/SKILL.md` files
2. Parse YAML frontmatter (custom parser, no external YAML lib)
3. Read `{skillsDir}/{name}/reference/*.md` files
4. Call provider-specific `mapToIR()` to normalize into IR

**Provider-specific parsing differences:**

| Provider | Fields Parsed | Special Handling |
|----------|--------------|-----------------|
| Claude Code | ALL IR fields | Richest — native support for everything |
| OpenCode | ALL IR fields | Same as Claude Code, different path |
| Cursor | name, description, license only | Minimal |
| Gemini | name, description | Detects `{{args}}` mustache patterns in body |
| Codex | name, description, argument-hint, license | Parses `argument-hint` string into args array; recovers `$ARGNAME` from body |
| Copilot | name, description, user-invokable, argument-hint | Parses hint string to args |
| Kiro | name, description, license, compatibility, metadata | |

### 3d. Body Rewriting

Two rewrite passes happen on skill bodies:

**Pass 1: Body term substitution** (`src/rewrite/body.js`)
- Model name: `Claude` -> `Gemini`, `GPT`, etc. (word-boundary regex)
- Config file: `CLAUDE.md` -> `GEMINI.md`, `.cursorrules`, `AGENTS.md`, etc.
- Ask instruction: `STOP and call the AskUserQuestionTool to clarify.` -> provider-specific

**Pass 2: Arg placeholder syntax** (`src/rewrite/args.js`)
Four syntax families:

| Family | Providers | Syntax |
|--------|----------|--------|
| Mustache | Claude Code, OpenCode | `{{argname}}` (lowercase) |
| Dollar | Codex | `$ARGNAME` (uppercase) |
| Collapsed | Gemini | `{{args}}` (single token, lossy) |
| None | Cursor, Copilot, Kiro | No arg syntax |

Conversion between families:
- Mustache <-> Dollar: direct name mapping with case change
- Any -> Gemini: collapse all individual args to `{{args}}` (lossy, with warning)
- Gemini -> Any: cannot expand (arg names unrecoverable, warning emitted)

### 3e. Skills Emission Strategy

All emitters use the shared `emitSkills()` function:

1. Clean target dir if `--force`
2. For each IR skill:
   - Build provider-specific frontmatter via `buildFrontmatter()`
   - Optionally transform body (Codex: `{{arg}}` -> `$ARG`; Gemini: collapse to `{{args}}`)
   - Emit lossy conversion warnings (e.g., "dropping allowed-tools", "dropping args")
   - Write `{skillsDir}/{name}/SKILL.md`
   - Write `{skillsDir}/{name}/reference/*.md` reference files

### 3f. Agent Parsing Strategy

Agent parsers handle 3 file formats:

| Format | Providers | How Parsed |
|--------|----------|-----------|
| `markdown-yaml` | Claude Code, OpenCode, Cursor, Gemini, Copilot | YAML frontmatter + markdown body |
| `toml` | Codex | `smol-toml` parser |
| `json` | Kiro | `JSON.parse()` |

**Kiro special handling:**
- JSON `prompt` field can be a `file://` URI — resolved to file content
- `resources` array split into `skills` (entries with `skill://` prefix) and extras
- Provider-specific fields like `toolAliases`, `toolSchema`, `welcomeMessage` preserved in `extras.kiro`

**Codex special handling:**
- TOML field `sandbox_mode` mapped to portable `permissionMode`:
  - `read-only` -> `plan`
  - `workspace-write` -> `dontAsk`
  - `danger-full-access` -> `bypassPermissions`

**OpenCode special handling:**
- `tools` field can be an object (`{ "Read": true, "Write": false }`) split into `tools` and `disallowedTools`
- Complex `permission` object approximated to `permissionMode`

**Copilot special handling:**
- Provider-specific fields (`target`, `userInvocable`, `handoffs`, `agents`, `metadata`) preserved in `extras.agents`

### 3g. Agent Emission Strategy

**Critical design decision:** During agent conversion, the `model` field is **always nulled out** (`model: null`). This prevents cross-provider model name conflicts (e.g., writing `gpt-4.1-mini` into a Claude Code agent file).

Agent emitters handle format-specific serialization:
- **markdown-yaml**: YAML frontmatter + body text
- **toml**: `smol-toml.stringify()` for Codex
- **json**: `JSON.stringify()` for Kiro

Each emitter includes lossy conversion warnings for unsupported fields.

### 3h. Lossy Conversion Awareness

The tool is explicitly designed for lossy conversion. Each emitter documents what it drops:

| Target | Dropped/Lossy Fields |
|--------|---------------------|
| Cursor (skills) | user-invokable, args, allowed-tools, compatibility, metadata |
| Gemini (skills) | user-invokable, args (collapsed), allowed-tools, license, compatibility, metadata |
| Codex (skills) | args (converted to argument-hint), allowed-tools, compatibility, metadata |
| Kiro (skills) | user-invokable, args, allowed-tools |
| Copilot (skills) | args (to argument-hint), allowed-tools, license, compatibility, metadata |
| Cursor (agents) | temperature, reasoningEffort, tools, disallowedTools, maxTurns, timeoutMins, isolation, mcpServers, skills, hooks, memory |
| Gemini (agents) | disallowedTools, permissionMode, background, isolation, mcpServers, skills, hooks, memory, reasoningEffort |
| Codex (agents) | temperature, tools, disallowedTools, maxTurns, timeoutMins, background, isolation, mcpServers, skills, hooks, memory |
| Copilot (agents) | temperature, reasoningEffort, disallowedTools, permissionMode, maxTurns, timeoutMins, background, isolation, skills, hooks, memory |
| Kiro (agents) | permissionMode, temperature, reasoningEffort, disallowedTools, maxTurns, timeoutMins, background, isolation, memory |

---

## 4. Code Quality Assessment

### Strengths

1. **Clean architecture**: The Parser -> IR -> Emitter pipeline is textbook compiler design. Adding a new provider requires only 3 things: a registry entry, a parser, and an emitter.

2. **Minimal dependencies**: Only `smol-toml` (for TOML support). Everything else is Node.js/Bun built-ins. The YAML frontmatter parser/generator is hand-written (no external YAML dependency).

3. **Comprehensive test suite**: 26 test files, heavily fixture-driven integration tests. Tests write to temp directories and clean up. Tests cover parsing, emission, rewriting, and full end-to-end conversion.

4. **Good separation of concerns**: Each parser/emitter is a small, focused module (~30-50 lines). Shared logic is properly extracted into `shared.js` files.

5. **Lossy conversion warnings**: Every field drop is explicitly warned. The user knows exactly what was lost.

6. **No state**: Purely functional pipeline. No global state, no caches, no persistence.

7. **Dry-run support**: `--dry-run` previews changes without writing.

8. **Reference file support**: Preserves `reference/*.md` files alongside skills.

### Weaknesses / Concerns

1. **Custom YAML parser is fragile**: The frontmatter parser (`src/utils/frontmatter.js`) is a hand-written ~75-line YAML subset parser. It handles simple scalars, boolean coercion, and 2-level nested arrays, but will break on:
   - Quoted strings with colons
   - Multi-line values
   - Nested objects beyond 2 levels
   - YAML anchors/aliases
   - Comments within frontmatter

2. **No TypeScript, no types**: Pure JavaScript with JSDoc comments. No type checking, no IDE autocomplete for IR shapes. Could lead to runtime errors from IR shape mismatches.

3. **Bun-only**: Requires Bun runtime. Not compatible with Node.js (uses `bun:test`, `bun.lock`). This limits deployment scenarios.

4. **Version 0.1.0 — very early**: Only 26 commits over 3 days (March 6-9, 2026). This is a nascent project.

5. **No programmatic API**: The CLI is the only interface. There is no `import { convert } from 'crucible'` public API — the `convert()` and `convertAgents()` functions are internal and not exported from a package entry point.

6. **Interactive-only CLI**: The CLI requires a TTY for provider selection. No non-interactive batch mode (e.g., `crucible --from claude-code --to cursor`).

7. **Provider-specific extras are opaque**: The `extras` field preserves provider-specific data but it's a black box — no documentation of what each provider stores there.

8. **Model name nulling is aggressive**: Agent conversion always sets `model: null`, discarding any model preference. This means converted agents lose their model binding.

9. **No Windsurf/Cline support**: Despite being popular AI coding tools, neither Windsurf nor Cline is supported.

---

## 5. Dependencies

| Dependency | Version | Purpose | Size |
|-----------|---------|---------|------|
| `smol-toml` | ^1.6.0 | TOML parsing/serialization (for Codex agents) | Tiny (~10KB) |

**Runtime requirement:** Bun v1.3+ (not Node.js compatible)

No other dependencies. No build tools, no transpilers, no bundlers.

---

## 6. License

**MIT License** — fully permissive. Can be integrated, modified, forked, or redistributed with no restrictions beyond preserving the copyright notice.

---

## 7. Core Conversion Algorithm Files

### Skills Pipeline
| File | Purpose | Lines |
|------|---------|-------|
| `src/convert.js` | Skills orchestrator (parse -> rewrite -> emit) | 90 |
| `src/ir.js` | Skills IR schema + validation | 77 |
| `src/parsers/shared.js` | Shared parsing (dir scan, frontmatter, arg recovery) | 148 |
| `src/emitters/shared.js` | Shared emission (write SKILL.md + references) | 109 |
| `src/rewrite/args.js` | Arg placeholder syntax conversion | 151 |
| `src/rewrite/body.js` | Model name / config file / ask instruction substitution | 50 |
| `src/registry.js` | Provider metadata (paths, model names, config files) | 103 |

### Agents Pipeline
| File | Purpose | Lines |
|------|---------|-------|
| `src/agents/convert.js` | Agent orchestrator (parse -> rewrite -> emit) | 70 |
| `src/agents/ir.js` | Agent IR schema + validation | 146 |
| `src/agents/parsers/shared.js` | Shared agent parsing (multi-format dispatch) | 88 |
| `src/agents/emitters/shared.js` | Shared agent emission (multi-format output) | 78 |

### Utilities
| File | Purpose | Lines |
|------|---------|-------|
| `src/utils/frontmatter.js` | YAML frontmatter parser/generator | 110 |
| `src/utils/fs.js` | File system helpers | 46 |
| `src/utils/warnings.js` | Warning collector | 30 |

---

## 8. Integration Feasibility for AI Maestro

### What AI Maestro Could Use

1. **Skills conversion**: AI Maestro's plugin system defines skills in Claude Code format (`.claude/skills/{name}/SKILL.md` with YAML frontmatter). Crucible could enable exporting AI Maestro skills to Cursor, Gemini, Codex, Copilot, and Kiro formats.

2. **Agent config conversion**: AI Maestro manages agent personas via `.claude/agents/*.md` files. Crucible could convert these to other harness formats.

3. **Multi-ecosystem plugin distribution**: If AI Maestro plugins need to be distributed to non-Claude-Code users, Crucible's conversion pipeline could generate the target format from the Claude Code source.

### Integration Approaches

**Option A: Fork + embed as a library**
- Extract `convert()` and `convertAgents()` as a proper library API
- Replace Bun-specific code with Node.js-compatible equivalents
- Import directly into AI Maestro's Next.js codebase
- Effort: Medium (1-2 days)

**Option B: CLI integration via shell**
- Call `crucible` CLI from AI Maestro shell scripts
- Requires Bun installed on the target machine
- Limitation: interactive-only CLI (no batch mode flags)
- Effort: Low, but fragile

**Option C: Port conversion logic to TypeScript**
- Rewrite the ~2K lines of core logic in TypeScript
- Integrate natively with AI Maestro's existing TypeScript codebase
- Add AI Maestro-specific conversions (`.agent.toml` support, plugin-aware conversion)
- Effort: Medium-High (2-3 days) but cleanest result

### Gaps for AI Maestro Integration

1. **No `.agent.toml` support**: AI Maestro uses TOML-based agent profiles, but Crucible only handles Codex TOML, not generic TOML agent configs.

2. **No plugin-level conversion**: Crucible converts individual skills/agents but has no concept of a "plugin" (a bundle of skills + agents + hooks + commands + rules + MCP configs). AI Maestro would need a higher-level orchestrator.

3. **No hooks/rules/commands/MCP conversion**: These Claude Code plugin elements have no equivalents in Crucible's IR.

4. **Missing Windsurf/Cline**: Two popular AI coding tools are not supported.

5. **Bun dependency**: AI Maestro uses Node.js + yarn. Requiring Bun as an additional runtime is undesirable.

---

## 9. Summary Assessment

Crucible is a well-architected, early-stage (v0.1.0) CLI tool for converting AI coding agent skills and configs between 7 harnesses. Its compiler-style Parser -> IR -> Emitter pipeline is clean and extensible. The codebase is small (~2K lines of core logic), has minimal dependencies (only `smol-toml`), uses MIT license, and has a comprehensive test suite.

**For AI Maestro integration, the most valuable assets are:**
- The provider registry metadata (paths, model names, config files)
- The IR schemas (a well-thought-out superset of fields across 7 providers)
- The lossy conversion logic (which fields to drop, how to warn)
- The body rewriting algorithms (model names, config file paths, arg syntax)

**The main barriers to integration are:**
- Bun-only runtime (AI Maestro uses Node.js)
- No programmatic API (CLI-only)
- No plugin-level conversion (AI Maestro needs more than skills+agents)
- Custom YAML parser is fragile

**Recommendation:** Port the core conversion logic (~2K lines) to TypeScript as a library module within AI Maestro, keeping the IR schemas and provider registry. This preserves the clean architecture while eliminating the Bun dependency and enabling plugin-aware conversion.
