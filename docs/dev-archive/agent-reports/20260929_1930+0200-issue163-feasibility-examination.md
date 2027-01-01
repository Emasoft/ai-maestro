# Issue 163 feasibility examination — amended design vs shipped state

**Date:** 2026-09-29 · **Owning card:** TRDD-4DC4QYP1 (column: backburner) · **Scope:** read-only examination, no code or rule changes.

**Verdict: FEASIBLE, and less work than the original directive — the owner's amendment
converges with what already shipped on two of its three scope points.** The user-scope
group-sharing purpose (#163) remains genuinely unshipped and is the real remaining work;
the local-scope slug-convention point reverses part of WY198OIP's own direction but the
tooling was deliberately built to hold both layouts, so the reversion is a rules/docs
change plus a migration, not a tool rewrite.

---

## 1. The amendment, decoded against the card

The owner's decision (verbatim on the card's Approval log) amends TRDD-4DC4QYP1's
original directive in five ways:

| # | Point | Original directive (issue #163) | Amended |
|---|---|---|---|
| 1 | TRUE PURPOSE | migrate all three scopes to new paths | **user-scope design folders SHARED BETWEEN AGENTS IN THE SAME GROUP** — group sharing is the aim; path migration is the mechanism |
| 2 | Local scope root | `<project-root>/.claude/local/design/` (in-tree, gitignored) | **`~/.claude/projects/<slug>/design/`** — mirror the slug convention local memory already uses |
| 3 | Project scope | `<root>/design/` | **unchanged** |
| 4 | Refused folder | four lifecycle folders incl. `refused/` | refused is a COLUMN inside proposals/ (already ruled 2026-09-24, TRDD-MQE5D28T) |
| 5 | Archived | (unspecified) | archived cards immutable, never resurrected (already ruled + shipped as the D8 write-guard) |

Points 4 and 5 are **already shipped** — the owner is restating settled design as
context, not requesting new work. Points 1–3 are the live design space.

## 2. Current state of every surface (evidence)

### 2.1 The four tools — scope machinery

All four pillar CLIs (`trddgrep`, `prrdgrep`, `specgrep`, and the board, which IS
trddgrep — `kanban` resolves to nothing on this machine; `~/.claude/rules/governance-trdd-kanban.md:49`
"board=trddgrep") share ONE implementation:
`~/.local/bin/trddgrep` is a bash launcher dispatching on argv[0] to
`$ROOT/scripts/<tool>.mjs` (launcher lines 22, 121), which resolves corpus roots
through `corpusRootFor()` in `lib/pillar/kinds.ts:272` — the single mapping point
(kinds.ts:245-247).

Current mapping (`lib/pillar/kinds.ts`):

- **project** — `<cwd>/design` (`defaultDesignDirFor`, kinds.ts:232); byte-identical
  to pre-scope behaviour. **Amdt point 3: zero conflict.**
- **local** — `<project-root>/.claude/local/design` (kinds.ts:273).
- **user** — resolves like project; `isUserCorpusPath()` (kinds.ts:293) classifies any
  path containing `cross-projects-coordination/…/design` as user scope
  (`USER_SCOPE_SEGMENT`, kinds.ts:278). The container exists and is EMPTY:
  `~/.claude/cross-projects-coordination/` holds only `.DS_Store` (0 md files).

**Key finding — the classifier already recognizes the slug layout as local:**
`scopeOfDesignDir` (kinds.ts:336-352) matches BOTH `…/.claude/local/design` AND
`…/.claude/projects/<slug>/design`, with the dual-recognition pinned in
`tests/unit/pillar-kinds.test.ts:91-100` ("classifies BOTH local layouts"). The code
comment (kinds.ts:321-327) states the slug path "holds all 22 local cards on this host
today" and "Both stay until the migration has run and the old layout is empty."

Measured today (2026-09-29): **31 card files at slug paths, 24 at in-tree paths,
across 9 projects — the split-brain WY198OIP set out to END is still live.** Worse,
host-wide duplicate-id check: **21 of 23 distinct card ids exist in BOTH roots**
(duplicated files, e.g. `TRDD-20260904…BAXXIG0J` in both
`~/.claude/projects/-Users-USER-ai-maestro/design/tasks/` and
`~/ai-maestro/.claude/local/design/tasks/`). WY198OIP's one-time
SessionStart migration hook (`on-session-start-trdd-state.py:149,377`) refuses to
migrate when both roots hold cards (its both-exist DRIFT branch), which is exactly the
state this host is in — so the migration has stalled rather than completed.

**Refused folder:** `TrddZone = ['proposals','tasks','archived']` (kinds.ts:124-125)
with the owner ruling quoted in-code (kinds.ts:117-123). A `LEGACY-REFUSED-FOLDER`
lint finding (WARN) flags 3 cards still in the physical `design/refused/` folder; 28
of 49 proposals in ai-maestro correctly carry `column: refused` inside `design/proposals/`.
The two shipped global rules still teach the FOUR-folder model
(`~/.claude/rules/trdd-design-tasks.md:41`, `~/.claude/rules/universal-kanban.md:58`
"`refused` into `design/refused/`") — a doc-vs-code drift the code's comment
acknowledges the direction of.

**Archived immutability:** shipped as the D8 write-guard —
`archivedWriteRefusal` (`lib/pillar/trdd-candidate.ts:30-34`) refuses EVERY write to an
archived card ("nothing may change one, not even `updated:` or the Approval log");
spec clause `3P-ZON-07` (terminal-freeze-boundary) is normative in
`design/specs/3-pillars-spec.md` (spec-version 4.0.0, commit 3e69534ef).

### 2.2 memgrep (fifth surface examined)

memgrep is a Rust binary (`~/.cargo/bin/memgrep`) — a SEPARATE implementation from the
Node pillar layer. Its Python sibling in the janitor plugin resolves local design via
`local_design_root()` → `<main_checkout_root>/.claude/local/design`
(`scripts/lib/trdd_common.py:187-200`), with the WY198OIP relocation quoted in its
docstring (line 190). **Amdt point 2 conflicts with memgrep's sibling library** — it
would need to re-point back to the slug path. The `memory_scopes.py` mirror subsystem
(`resolve_local_design_dir_for` :655, `sync_local_design_mirror` :734) still targets
the slug path — dead code for design since WY198OIP, which would become live again
under the amendment. The WY198OIP STATE block itself flagged this subsystem as
follow-up-TRDD material.

### 2.3 The shipped rules (USER scope, `~/.claude/rules/`)

| File | Scope statement today | Amended design impact |
|---|---|---|
| `trdd-design-tasks.md` (IND base) | LOCAL = `<project-root>/.claude/local/design/` (:38); USER = janitor plugin DATA dir (:40); four lifecycle folders incl. `refused/` (:41) | LOCAL row must change back to the slug path (reverting WY198OIP's edit to THIS file); refused folder wording must change (already lagging the code); USER row must gain the group-shared path |
| `universal-kanban.md` | `refused` → `design/refused/` (:58) | Must drop refused/ as a folder; slug-vs-in-tree not otherwise mentioned |
| `governance-trdd-kanban.md` | `LOCAL ~/.claude/projects/<slug>/design` (:150) | **Already teaches the amended path — zero change** |
| `janitor-footprint.md` | 2 slug-refs, 1 in-tree-ref | Mixed; needs a pass whichever way |
| `reports-and-memory.md` | LOCAL memory = slug path (:71) | Unchanged (memory is a different subsystem the owner's points don't touch) |

### 2.4 The ai-maestro overlays (`rules/aimaestro/`)

`aimaestro-kanban-multiagent.md:65` — local kanban root is ALREADY
`~/.claude/projects/<agent-slug>/design/`. **Already matches the amendment.**
`aimaestro-trdd-approval.md:110-121` — three-kanban discriminator table (project-id /
host-id / created-by) with the caveat that `scope: user` and the discriminator fields
are "a proposed addition to the IND base, coordinated with the ai-maestro-janitor…
Until they ship". **The overlay side of the three-scope design is fully drafted and
waiting on the IND base, exactly what this card authorizes.**

### 2.5 The specs (`design/specs/`)

`3-pillars-spec.md` 4.0.0 (normative): clause `3P-TRDD-06` (:346-348) pins local as
`~/.claude/projects/<slug>/design/` — **the spec is on the AMENDED side already**;
clauses `3P-ZON-01` (:451, "four lifecycle folders… `refused/`") and `3P-ZON-02`
(:457, "`refused/` ⇒ `column: refused`") and `3P-ZON-04` (:473, refusal moves to
`refused/`) still teach the four-folder model — **the spec LAGS the refused merge that
the owner cites as already decided.** So the amendment's folder points require a
spec-version bump under `3P-VER-01` (a MUST changes → MAJOR, 4.0.0 → 5.0.0), not a new
contract. The other nine specs carry no scope-path references (grep: single hit,
3-pillars-spec.md:347).

### 2.6 The corpus (232 open cards)

- `grep -h "^scope:" design/tasks/*.md design/proposals/*.md`: **118 cards carry
  `scope: project`; 0 carry `scope: local` or `scope: user`** (65 cards have no scope
  field — default project, kinds.ts:329-335).
- Cards referencing the affected paths: **1** — the owning card 4DC4QYP1 itself
  (grep for `local/design|cross-projects-coordination` across design/).
- Cards referencing WY198OIP: **0** in ai-maestro's corpus (WY198OIP itself is
  ARCHIVED-COMPLETE in the janitor repo at
  `design/archived/TRDD-20260917_055912+0200-WY198OIP-…md`).
- **No open card's assumptions are invalidated by the amendment.** The migration is
  concentrated in tools (1 file), rules (4 files), one spec (3 clauses), and the
  janitor plugin's Python lib.

## 3. Feasibility verdict per surface

| Surface | Conflicts or extends? | Files that would change |
|---|---|---|
| **trddgrep/prrdgrep/specgrep scope resolution** | EXTENDS. `corpusRootFor` flips local's one line (kinds.ts:273); `scopeOfDesignDir` already classifies slug paths as local (no change); `isUserCorpusPath` already recognizes the group container (no change). Tests pin the dual layout — the in-tree test line becomes the legacy-layout test. | `lib/pillar/kinds.ts` (1 line + docstring), `tests/unit/pillar-kinds.test.ts` |
| **memgrep sibling (janitor Python lib)** | CONFLICTS — `local_design_root()` re-points to slug path; the dormant `memory_scopes.py` mirror subsystem becomes relevant again. Both changes are in the janitor repo, coordinated not direct. | `ai-maestro-janitor/scripts/lib/trdd_common.py`, possibly `memory_scopes.py` disposition (the dead-code follow-up WY198OIP already flagged) |
| **Shipped rules (USER scope)** | EXTENDS with one REVERSAL: the LOCAL row returns to the slug path (undoes WY198OIP's edit of `trdd-design-tasks.md:38`); USER row gains the group-shared path; refused/ wording aligns to the already-shipped column model. Note `governance-trdd-kanban.md:150` already matches. | `~/.claude/rules/trdd-design-tasks.md` (USER copy lives in the janitor repo), `universal-kanban.md`, `janitor-footprint.md` |
| **ai-maestro overlays** | ALREADY ALIGNED. `aimaestro-kanban-multiagent.md` pins the slug local root; `aimaestro-trdd-approval.md` carries the drafted discriminator table awaiting the IND base. | None (possibly a caveat-line removal once the IND base ships) |
| **Specs** | EXTENDS + CATCH-UP. `3P-TRDD-06` already says slug-path local (no change); `3P-ZON-01/-02/-04` must drop the refused FOLDER (the merge already shipped in code) — a MAJOR bump to 5.0.0. | `design/specs/3-pillars-spec.md` (3 clauses + version) |
| **Project corpus** | UNAFFECTED. 118/118 scope'd cards are project; path unchanged; 0 open cards reference the affected paths. | Nothing |
| **The physical refused/ folder** | 3 legacy cards flagged by the existing LEGACY-REFUSED-FOLDER lint; a `trddgrep move` per card (or the tool's own fix pass) settles them; folder then removed. | `design/refused/` (3 files, tool-mediated moves) |

## 4. The supersession answer (WY198OIP)

**They coexist on disk today, and the amendment supersedes WY198OIP's DIRECTION for
the design corpus only — not its work, and not its memory boundary.**

- WY198OIP (janitor repo, `column: complete`, archived) moved the local design root
  OUT of the slug tree into the project tree (`.claude/local/design`, gitignored),
  closing a split-brain where trddgrep resolved local one way and the janitor's
  Python lib the other.
- The amendment reverses that direction: local design returns to
  `~/.claude/projects/<slug>/design/`, converging with local MEMORY's slug convention
  (one slug tree per project holding both `memory/` and `design/`). The owner states
  this as an improvement on the original proposals — the privacy aim is served by the
  slug tree's being outside every repo (nothing can leak a card into a push), which is
  a STRONGER privacy guarantee than gitignore-in-tree.
- WY198OIP's own text draws the boundary it leaves intact: "wikimem LOCAL memory dir
  (~/.claude/projects/<slug>/memory/) is untouched — a different subsystem." The
  amendment un-does the DESIGN half of the move and leaves the MEMORY half exactly
  where WY198OIP left it.
- **Materially:** WY198OIP's shipped code (the SessionStart migration hook, the
  resolver, the rules edit) must be re-pointed, not reverted-and-forgotten — and the
  card is archived-immutable, so the supersession is recorded on a NEW card citing
  WY198OIP, never by editing the archived one. The dual-layout classifier and its
  tests, which WY198OIP's follow-up work built, survive unchanged and become the
  mechanism that makes the reversal low-cost.
- **The debt to retire either way:** the host currently holds BOTH layouts with 21 of
  23 distinct local card ids DUPLICATED across them (measured above) — the exact
  split-brain WY198OIP existed to end, resurrected by its own both-exist refusal
  stalling the migration. Whichever path wins, the migration must be completed and one
  root emptied, or the duplicate-id uniqueness rule (3P-IDX, "MUST be unique across
  BOTH scope roots") is unenforceable in practice.

## 5. Risks for the design pass

1. **Duplicate local corpus (live today).** 21 duplicated ids across the two local
   roots. The migration design must pick the survivor of each pair by content
   comparison, not by folder preference — some slug copies may be NEWER (both roots
   were written after 2026-09-17).
2. **Two shipped rules contradict the code today** (four-folder model vs
   three-zone code). The spec and rules pass should land together so the corpus stops
   teaching two models.
3. **The group-access layer is untouched by everything above.** Issue #164 (group
   membership enforcement on read/write, OPEN) is a separate card; the owner's
   point 1 says group sharing is the PURPOSE, so 4DC4QYP1's scope must explicitly
   fence out #164's access-control work or the two cards will collide on the same
   files.
4. **WY198OIP's known gaps carry forward:** no lock across concurrent SessionStart
   migrations; daemon-only consumers never trigger the hook. A slug-path migration
   inherits both unless the design addresses them.
