# Subagent Persistent Memory Semantics

Source: https://code.claude.com/docs/en/sub-agents.md (section `#enable-persistent-memory`)
Fetched: 2026-04-13

## 1. `memory:` frontmatter field

Valid values (verbatim from docs):
- `user`
- `project`
- `local`

**No** `team` value exists. Only these three scopes are documented.

## 2. Storage paths (exact, verbatim from docs)

| Scope     | Path                                          | Use when                                                  |
|-----------|-----------------------------------------------|-----------------------------------------------------------|
| `user`    | `~/.claude/agent-memory/<name-of-agent>/`     | learnings apply across all projects                       |
| `project` | `.claude/agent-memory/<name-of-agent>/`       | project-specific, shareable via version control           |
| `local`   | `.claude/agent-memory-local/<name-of-agent>/` | project-specific, NOT checked into version control        |

The directory name is the subagent `name` field, not the plugin name.

## 3. CRITICAL: plugin-shipped subagent with `memory: project`

The docs **do not explicitly state** where the memory lands when a subagent is shipped inside a plugin installed at user scope but declares `memory: project`. Based on documented path semantics (`.claude/agent-memory/` = relative to the project root, not the plugin install dir) and the fact that the subagent "starts in the main conversation's current working directory" (line 235), the memory is written into the **PROJECT where Claude Code is invoked** (`<cwd>/.claude/agent-memory/<name>/`), NOT into `~/.claude/plugins/cache/`. The plugin install dir (`~/.claude/plugins/cache/`) is never referenced as a memory location in the docs.

**Verification recommended** before relying on this — the behavior is implied, not spelled out. File a docs feedback request or test empirically.

## 4. Read/write mechanism (automatic)

When `memory` is set:
- System prompt is auto-injected with instructions to read/write the memory directory
- System prompt also auto-includes the first 200 lines or 25KB of `MEMORY.md` (whichever comes first)
- Read, Write, and Edit tools are **automatically enabled** so the subagent can manage memory files
- There is no dedicated "memory tool" — the subagent uses standard file I/O on `MEMORY.md` and sibling files in the directory

Convention: `MEMORY.md` is the entry point. The subagent is instructed to "curate `MEMORY.md` if it exceeds" the 200-line / 25KB limit.

## 5. Size limits and structure

- Auto-injected preview cap: **first 200 lines OR 25KB** of `MEMORY.md`, whichever comes first
- No other structural requirements; the subagent curates additional files freely in the directory
- Docs recommend: keep `MEMORY.md` as an index of one-line entries with details offloaded to sibling files

## 6. `memory:` vs `context: fork` (skills)

These are **inverses** (per docs line 394-396):
- **Subagent with `skills:`** — the subagent controls the system prompt; skill content is injected into the subagent at startup
- **Skill with `context: fork`** — the skill injects its content into an agent (forks a new subagent context to run in)

Both use the same underlying system; the difference is who owns the system prompt.

`memory:` is orthogonal to `context: fork` — memory is persistent cross-session storage, while `context: fork` is a one-shot isolation mechanism for skill execution. They can coexist.

## 7. Good organization patterns (from docs)

- Default to `project` scope (shareable via git)
- Use `user` for cross-project learnings, `local` for gitignored project knowledge
- Tell the subagent to consult memory before work and update it after
- Add a line in the subagent body: "Update your agent memory as you discover codepaths, patterns, library locations, and key architectural decisions."
