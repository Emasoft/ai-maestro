# DRAFT — janitor coordination proposal (HELD, not posted)

> **Status:** DRAFT for USER review. Target repo: `Emasoft/ai-maestro-janitor`.
> Post as a GitHub **issue** (Method 1, cross-repo rule) only on the USER's explicit go.
> Governs: `TRDD-U9UNWXMV` Phase 2. Co-ratification pattern: like the BSW change (janitor#100) and the 3-pillars split (janitor#73).

---

## Proposed issue title

`IND-base extension: add scope:user + project-id/host-id/repo fields to trdd-design-tasks.md (three-tier kanban)`

## Proposed issue body

_Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._

### Summary

ai-maestro has ratified a **three-tier TRDD scope↔kanban model** (`TRDD-U9UNWXMV`). Each TRDD's scope binds it to exactly ONE kanban, where a kanban is a **QUERY over the TRDD corpus**, never a store:

```
kanban(local,  agent) = { TRDD | scope=local   ∧ created-by=agent (author == assignee) }
kanban(project, proj) = { TRDD | scope=project ∧ project-id=proj }
kanban(user,   host)  = { TRDD | scope=user    ∧ host-id=host }        (1 per host)
```

The **DEP overlay side already landed** in ai-maestro (both files git-tracked on the `governance-rules` branch):
- `06d9f439` — `aimaestro-kanban-multiagent.md`: the three kanbans as queries.
- `ab749309` — `aimaestro-trdd-approval.md`: the per-TRDD scope-discriminator table.

Those overlays document the fleet model but **rest on three small additions to the IND base** `trdd-design-tasks.md` — which is **janitor-owned** (shipped globally to `~/.claude/rules/`). Per the layering discipline (DEP EXPANDS IND, never restates it; IND is canonical in the janitor repo), the base change must be made HERE and co-ratified, not edited into ai-maestro's shipped copy. This issue requests that change.

### The requested delta (additive + backward-compatible)

All three are **optional/additive** — absent = today's exact behavior. (Verified: 38/38 live ai-maestro TRDDs use `scope: project`; **none** carry any of the new fields yet, so rollout is clean.)

1. **`scope:` enum gains `user`.** Today the base defines `scope: project | local`. Add a third value:
   `scope: project | local | user`.
   - `user` = cross-project / cross-team knowledge scoped to ONE host: global issues, proposals, mandates that belong to no single project.
   - It parallels the memory system's existing **USER** scope 1:1 (LOCAL/PROJECT/USER), so TRDDs get the same taxonomy memory already uses.

2. **`project-id:` — the project discriminator (the one genuinely-new field).**
   - `scope: project` TRDDs **MUST** carry `project-id` (stable, repo-independent — a project may span N GitHub repos but is ONE kanban).
   - `scope: user` and `scope: local` TRDDs **MUST NOT** carry `project-id`.
   - Greppable lint target: a `project`-scoped TRDD without a resolvable `project-id`, or a `user`/`local` TRDD carrying one.

3. **`host-id:` and `repo:` field definitions.**
   - `host-id:` — the **user-scope** discriminator (which host's global board). May be implicit from the host store; a field makes it greppable.
   - `repo:` — **per-card metadata** for a multi-repo project (names which of the project's repos a card touches). It is **NOT** a discriminator — the `project-id` is; `repo` is an annotation.

4. **The host-wide (user) design root.** Define where `scope: user` TRDDs live: a **host-level user store that mirrors the USER memory root** (the janitor's fixed plugin-DATA memory dir already anchors USER-scope memory; the USER-scope TRDD root should sit alongside it, host-only, not per-project, not pushed into any repo). LOCAL (`~/.claude/projects/<slug>/design/`) and PROJECT (`<repo>/design/`) roots are unchanged.

### Why IND-base and not a DEP overlay

`scope`, `project-id`, `host-id`, and the design roots are **structural properties of a TRDD file** — every consumer of the corpus (any project's Claude, memgrep, trddgrep, the folder-lifecycle tooling) must agree on them. That is exactly what the IND base exists to standardize; a per-fleet DEP overlay cannot own the file format. This mirrors why the 3-pillars split (janitor#73) put the base rules in the janitor.

### Backward-compatibility contract

- Additive only: no existing field changes meaning; no existing TRDD becomes invalid.
- Absent fields = today's behavior (a TRDD with no `scope` is `project`, as now; no `project-id` = no project binding, as now).
- The MUST/MUST-NOT rules above are **lint targets**, enforced incrementally on next-touch (same policy the base already uses for v1 `status:` → v2 `column:` migration), never a mass rewrite.

### Ask

1. Co-ratify the four additions into `trdd-design-tasks.md` (IND base) in the janitor repo.
2. Ship via the normal plugin release so `~/.claude/rules/trdd-design-tasks.md` picks them up fleet-wide.
3. Once shipped, ai-maestro lands the derived EHTs on its side (CLI `--project`/`--repo` flags on `amp-kanban-create-task`; the TRDD frontmatter schema in `lib/trdd-store.ts`; the routing-lint) — tracked as children of `TRDD-U9UNWXMV`.

Full design + reconciliation (what already exists vs. what's new): `TRDD-U9UNWXMV` in ai-maestro (`design/tasks/`).

---

## Notes for the USER (not part of the issue body)

- **Why held:** posting to the janitor tracker is a shared-repo publish under the shared @Emasoft identity — outward-facing, your go required (cross-project rule Method 1).
- **The local IND handoff source is STALE** (`design/rules-refactor/independent/trdd-design-tasks.md` in ai-maestro) — do NOT edit it; the canonical file is in the janitor repo. This proposal targets the janitor, correctly.
- **To post:** `gh issue create --repo Emasoft/ai-maestro-janitor --title "<title above>" --body-file <this file's issue-body section>` — or I'll assemble the exact command on your word.
