c1:
1
c2:
0
orchestrator lines:
80:  orchestrator sends it, not this file's author.
section:
Reading ~/ai-maestro/design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md...
## 7. Derived cards — depth-1 children of TRDD-7KY62GNB

**Wording flag:** the brief says "siblings of TRDD-7KY62GNB". 7KY62GNB has no `parent-trdd:`
(✓ VERIFIED frontmatter read), so it has no siblings. Proposed: each card below is a depth-1 CHILD
in 7KY62GNB's `eht:` (they gate its completion, and the plugin should not publish without them; Q4:
C1-C8 land before the first publish, C9 after), each with `derived: true`, `derived-kind: eht`, and
parent `parent-trdd: 7KY62GNB`, empty `npt:`/`eht:`, ordered among themselves by `blocked-by:`
(never by `npt:`). Filed with `trddgrep new` by the implementing plugin session, not by this plan.
File C1–C9 in the parent's corpus, the ai-maestro `design/tasks/`, so parent and children share one
corpus and the depth-1 `eht:` invariant stays checkable; each child's code lands in the plugin
repository and is cited in its `implementation-commits:` as `<repo>@<sha>`.

| # | title | scope (one unit) | ordering | done when |
|---|---|---|---|---|
| C1 | Per-scope index location independent of ai-maestro | `pillarIndexDirFor`; drop the two rungs and both overrides (DD4); nested `*` gitignore; unwritable → warn + walk; re-point the 4 callers; `index-verify --all` over the registry | — | fixture: the PROJECT/LOCAL index lands in `.claude/local/pillar-index/` and `git status --porcelain --ignored` shows it ignored; the USER index lands in `~/.claude/3-pillars/pillar-index/` under a redirected HOME; nothing is created under `~/.aimaestro` or `~/.cache`; a neuter (restore the `~/.aimaestro` rung) reddens a test named for it |
paths:
rc=1
specgrep: 11 document(s), 382 record(s) — clean
lint_rc=
 ...3-pillars-multiscope-workgroup-revision-plan.md | 28 ++++++++++++----------
 1 file changed, 16 insertions(+), 12 deletions(-)
lint_rc=0
cmp_rc=0
