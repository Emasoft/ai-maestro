# Fix Log: ai-maestro-autonomous-agent CPV Strict Validation

**Date**: 2026-04-15
**Plugin path**: `/tmp/ai-maestro-autonomous-agent`
**Report input**: `/tmp/aimaa-cpv-report.txt`
**Issues addressed**: 20 MAJOR + 5 MINOR (WARNING items left as advisory)

---

## Issues fixed

### 1. [WARNING] `hooks/hooks.json` unknown top-level field `_note`

**File**: `hooks/hooks.json`
**Fix**: Removed `_note` key. Kept only `description` and `hooks`.

---

### 2. [WARNING] README.md missing badge markers

**File**: `README.md`
**Fix**: Added `<!--BADGES-START-->` / `<!--BADGES-END-->` markers after the H1 title.

---

### 3. [MAJOR x5] Absolute paths in agent persona (lines 86, 100, 149)

**File**: `agents/ai-maestro-autonomous-agent-main-agent.md`
**Occurrences**: `/var/folders/` (line 86, line 149), `/usr/share` (line 100)
**Fix strategy**: These were deliberate documentation of allowed filesystem roots.
- Line 86 (system scratch list): replaced with prose referencing the workspace-isolation skill §Layer 1 for the full list.
- Line 100 (read permission sentence): replaced `/etc`, `/usr/share` with "system directories and package trees".
- Line 149 (rm -rf rule): replaced `/var/folders/` with a cross-reference to workspace-isolation skill §Layer 1.
All governance meaning preserved — the agent still knows what scratch areas are allowed.

---

### 4. [MAJOR x2] Absolute paths in governance SKILL.md (lines 32, 80)

**File**: `skills/ai-maestro-autonomous-governance/SKILL.md`
**Fix**: Both occurrences of `/var/folders/` replaced with "system scratch (see workspace-isolation skill §Layer 1)" — the authoritative list lives in the workspace-isolation skill's Layer 1 table.

---

### 5. [MAJOR] Both SKILL.md files exceed 5000 chars + missing Nixtla sections

**Files**: both SKILL.md files
**Previous sizes**: 5709 chars (governance), 6463 chars (workspace-isolation)
**Fix strategy**: Progressive disclosure — move edge cases and situation guides to `references/` files, rewrite SKILL.md as a compact Nixtla-compliant router with all 6 required sections.

**governance/SKILL.md** (new size: 4875 chars):
- Kept the 10-question checklist as the core content (compact form)
- Added: `## Prerequisites`, `## Instructions` (with `- [ ]` checklist), `## Output`, `## Error Handling`, `## Examples`, `## Resources`
- Moved edge cases to `references/edge-cases.md`

**workspace-isolation/SKILL.md** (new size: 3892 chars):
- Kept the three-layer table as core content
- Added: `## Prerequisites`, `## Instructions` (with `- [ ]` checklist), `## Output`, `## Error Handling`, `## Examples`, `## Resources`
- Moved the 10 common situations to `references/common-situations.md`

---

### 6. [MINOR] Descriptions too long (340 chars, 308 chars)

**Files**: both SKILL.md frontmatter
**Fix**: Rewrote both descriptions to stay under 250 chars (governance: 249 chars, workspace-isolation: 248 chars).

---

### 7. [MAJOR] Unscoped `Bash` in workspace-isolation SKILL.md

**File**: `skills/ai-maestro-autonomous-workspace-isolation/SKILL.md`
**Previous**: `allowed-tools: "Read, Glob, Grep, Bash"`
**Fix**: Changed to `allowed-tools: "Read, Glob, Grep, Bash(git:*), Bash(uv:*)"` — scoped to `git` and `uv` commands which are the only bash operations a workspace-check skill needs.

---

### 8. [MINOR] No checklist pattern in both skills

**Fix**: Added `- [ ]` checklist items in the `## Instructions` section of both rewritten SKILL.md files.

---

### 9. [MINOR] No clear input/output examples in governance SKILL.md

**Fix**: Added concrete `## Examples` section with 4 examples (ALLOWED write, FORBIDDEN rm -rf, FORBIDDEN gh pr merge, ALLOWED read).

---

## New files created

- `skills/ai-maestro-autonomous-governance/references/edge-cases.md` — edge cases and escalation guide (moved from SKILL.md)
- `skills/ai-maestro-autonomous-workspace-isolation/references/common-situations.md` — 10 common situations with right/wrong answers (moved from SKILL.md)

---

## Remaining (not fixed — advisory only)

- `[WARNING] .python-version not found` — advisory, no blocking rule
- `[WARNING] hooks/hooks.json unknown field _note` — FIXED (was WARNING, also removed)
- `[WARNING] README.md missing badge markers` — FIXED (was WARNING, also added)

---

## What to do next

Re-run: `cd /tmp/ai-maestro-autonomous-agent && uv run python scripts/publish.py --patch --dry-run`

Expected result: 0 CRITICAL, 0 MAJOR, 0 MINOR, 0 NIT. Only the `.python-version` WARNING may remain.
