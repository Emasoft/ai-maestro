# TRDD-WLWHVMKT box (line 281) — APPLY-READY proposal: permit an out-of-`~/agents/` dir-fixture for the sanctioned external-workdir-adoption feature

**Prepared:** 2026-09-25T22:54+0200 (worker dispatch, branch `fix/pillar-cli-issues-165-167`); reviewed 2026-09-25 (adversarial fork: fidelity, security intent, and 963CTSUO status confirmed; completeness flag + optional Change 3 added).
**Card:** `design/tasks/TRDD-20260711_131006+0200-WLWHVMKT-external-workdir-adoption.md` — acceptance box at line 281
**For:** OWNER decision + application. No tracked file was edited by this dispatch.

## Provenance

The 2026-09-10 implementer report was LOCATED, not reconstructed:
`reports_dev/trdd-implementer/20260910_095058+0200-WLWHVMKT.md`, section
"Box 5 -- proposed wording (not applied)" (lines 240-307). Its two old-text/new-text
blocks are reproduced below verbatim; em-dashes restored (`--` → `—`) to match the
live file. both anchors re-verified against the current tree on 2026-09-25:
line 137 and line 163 are byte-identical to the old text (unchanged since 2026-09-10;
byte-level `diff` of the proposal's old-text blocks against the live lines confirmed
both, closing the invisible-whitespace residual), so the diff applies cleanly today.

**Security intent preserved.** This is NOT a blanket loosening: a scenario that does
not declare `external-workdir-adoption: true` in frontmatter gets NO exception — the
existing rule and the BUG-001 trip-wire apply unchanged. The carve-out covers exactly
the one owner-mandated feature (WLWHVMKT), distinguishes the Wizard "Import from
existing folder" flow (still `~/agents/`-only) from the separate adoption flow, and
keeps the hard bans: never `~/ai-maestro/`, `~/.claude/`, never outside `$HOME`,
never any real agent's workdir. Test fixtures remain under `~/agents/` for every
non-adoption scenario.

---

## Change 1 — `tests/scenarios/SCENARIOS_TESTS_RULES.md:137`

**Old text (verbatim, one paragraph):**

```
**The Wizard is the enforcement surface.** Every scenario creates and modifies agents only via the Agent Creation Wizard (or equivalent UI dialogs). The Wizard writes to `~/agents/<name>/` and rejects any other target (G03-ENFORCE + G03-SAFETY in `services/element-management-service.ts:5074-5129`). If during a scenario step you see any UI that would let an agent be created or edited to live outside `~/agents/`, that is a critical security bug — STOP, record it as BUG-001 in the report, file a P0 proposal, and fail the scenario (do not proceed).
```

**New text:**

```
**The Wizard is the enforcement surface.** Every scenario creates and modifies agents only via the Agent Creation Wizard (or equivalent UI dialogs). The Wizard writes to `~/agents/<name>/` and rejects any other target (G03-ENFORCE + G03-SAFETY in `services/element-management-service.ts:5074-5129`), **with one sanctioned exception: TRDD-WLWHVMKT's external-workdir-adoption feature, which lets a MAINTAINER agent adopt an existing repo in place under `~/Code/<project>` (or another `$HOME`-scoped path) via `allowExternalFolder`. A scenario testing THAT feature specifically MUST declare it in frontmatter (`external-workdir-adoption: true`) and MUST still confirm the adopted path is under `$HOME`, is NOT `~/ai-maestro/`, `~/.claude/`, or any other source/config folder, and was reached through the app's own adoption UI (never typed into a plain "create agent" field).** If during a scenario step you see any UI that would let an agent be created or edited to live outside `~/agents/` **without going through the sanctioned adoption flow above, or that would let adoption target `~/ai-maestro/`, `~/.claude/`, or outside `$HOME`**, that is a critical security bug — STOP, record it as BUG-001 in the report, file a P0 proposal, and fail the scenario (do not proceed).
```

## Change 2 — `tests/scenarios/SCENARIOS_TESTS_RULES.md:163`

**Old text (verbatim, one list item):**

```
6. The fixture path is NEVER under `~/ai-maestro/`, `~/.claude/`, or any other source/config folder. If the app lets you point "Import" at an outside path, that is a critical security bug — same treatment as above.
```

**New text:**

```
6. The fixture path is NEVER under `~/ai-maestro/`, `~/.claude/`, or any other source/config folder. If the app lets you point "Import" at an outside path, that is a critical security bug — same treatment as above. **This applies to the Wizard's "Import from existing folder" flow specifically; it does not permit or forbid the separate, sanctioned external-workdir-adoption flow (see the exception in the "Wizard is the enforcement surface" paragraph above) — the two flows are different UI surfaces with different rules, and a scenario must not conflate "Import" fixture rules with adoption fixture rules.**
```

---

## 963CTSUO status (dependency of WLWHVMKT box 279, one-line report only)

`design/tasks/TRDD-20260910_094841+0200-963CTSUO-registry-status-sessions-not-updating.md` — frontmatter: `status: tasked`, `column: planned`, CRITICAL / P0 bugfix, `assignee: ai-maestro-dev`, `attempts: 0`, `implementation-commits: []` — **not started** (no STATE block exists in the file; line 114 of the file notes it is tracked via WLWHVMKT's own STATE block rather than `blocked-by`).

## Completeness flag (adversarial review, 2026-09-25) — inherited from the 2026-09-10 proposal

The two hunks above are NOT sufficient on their own: Rule 0 contains two earlier passages that contradict the new exception and are left unamended, so a runner reading top-to-bottom meets the ban first with no statement of which wins:

- **`tests/scenarios/SCENARIOS_TESTS_RULES.md:121`** — the hard-invariant paragraph: *"Every agent that a scenario creates, modifies, or touches lives under `~/agents/<name>/`. No title is exempt. No test mode is exempt. No import flow is exempt."*
- **`tests/scenarios/SCENARIOS_TESTS_RULES.md:135`** — the last bullet of "Paths that no scenario ever creates or modifies an agent inside": *"Any other user-owned source, config, or notes folder"* — which plainly covers `~/Code/<project>`, the exact target the exception sanctions.

Minimum fix before applying: accept this flag as part of the owner decision. Recommended (drafted below, owner may reject): a third hunk that points the earlier passages at the exception.

## Change 3 (optional, drafted by the 2026-09-25 review — owner accepts or rejects) — `tests/scenarios/SCENARIOS_TESTS_RULES.md:121`

**Old text (verbatim, one paragraph):**

```
**Every agent that a scenario creates, modifies, or touches lives under `~/agents/<name>/`. No title is exempt. No test mode is exempt. No import flow is exempt.**
```

**New text:**

```
**Every agent that a scenario creates, modifies, or touches lives under `~/agents/<name>/`. No title is exempt. No test mode is exempt. No import flow is exempt.** *Sole exception: a scenario declaring `external-workdir-adoption: true` in frontmatter, limited to the sanctioned TRDD-WLWHVMKT adoption flow ("The Wizard is the enforcement surface" below) — every other path in this list stays absolute.*
```

## Why not applied here

Loosening Rule 0 of the scenario rulebook is a governance edit above an implementer's
tier; the owner applies it. Verified during this dispatch: no edit was made to any
tracked file; this report is the only artifact.
