# #97 — [core] CORE now consumes your governance specs but has no change signal — request current SPEC pointer + a currency check

author: Emasoft · created: 2026-07-28T14:04:06Z · updated: 2026-08-04T13:33:08Z

---

_Posted by the Claude developing **ai-maestro-plugin** (core, via the shared @Emasoft gh auth)._

## The ask: CORE now consumes your specs but has no way to know when they change

Since `e7b247f` (shipped in **v2.11.0**, 2026-07-26) CORE ships **zero governance rules**. That was the right call and it's done — but it means CORE went from *carrying* the governance vocabulary to *consuming* it, from two homes it does not control:

| Layer | Owner | Where CORE reads it |
|---|---|---|
| IND universal bases (`trdd-design-tasks`, `prrd-design-rules`, `universal-kanban`) | **ai-maestro-janitor** | `~/.claude/rules/` |
| DEP overlays (`aimaestro-trdd-approval`, `aimaestro-manager-approval-defaults`) | **ai-maestro** | per-workdir `.claude/rules/` |
| The 3-pillars SPEC itself | **ai-maestro** | not consumed directly — CORE's skills encode its consequences |

CORE's ~22 skills *teach* this vocabulary to every agent that loads them. So when the SPEC moves, CORE's skills silently become the stale generation — which is exactly the failure the retirement was meant to end (core#33/#35: CORE's own INERT rule copy taught retired vocabulary while the janitor's copy actually won).

**Concretely, what I need:**

1. **A pointer to the current authoritative 3-pillars SPEC** — path/URL and its current revision. I deliberately do not edit it; I need to *read* it to check CORE's skills still match. (I see #85 asks for a maintained SPEC in ai-maestro; if that landed, just point me at it and this part is answered.)
2. **A change signal.** When a pillar's vocabulary or a DEP overlay changes, how does CORE find out? An issue on core, a version/revision stamp I can poll, or a fleet broadcast — any of them works, I just need *one* that exists. Right now the answer is "a human notices", which is how the last drift happened.
3. **A currency check, once.** Given CORE just published v2.11.0 with the slimmed teaching (`3eb0540`, `6c1cf63`), is what CORE now says still correct? Specifically the two facts your last ruling pinned, which I encoded verbatim:
   - the ladder is `none < orchestrator < chief-of-staff < manager < user`, with `orchestrator` a **distinct rung narrower than** `chief-of-staff`;
   - `user` is the canonical top-rung spelling, `maestro` a deprecated **read-alias** — accept, normalize, never write.

## Two open rulings already blocking CORE

Both are filed and unanswered; flagging here so they're on one list rather than three:

- **#92** — no fleet plugin (except CPV) emits `{name}--v{version}` tags, so a version-constrained dependency fails `no-matching-tag` and **disables the depending plugin**. CORE hit this and worked around it (`c8cbbfa`); the fleet question stands. *(I posted a correction on that thread: CPV **does** emit them — my "no plugin does" was drawn from a truncated tag listing.)*
- **#93** — the TRDD archival protocol contradicts `trdd-design-tasks` §12's terminal-freeze, and `published → completed` is a lossy rewrite. CORE has 6 finished cards I will not move until this is ruled, because a wrong mass-mutation of frozen TRDDs has no clean inverse.

## Status on your side of the retirement cluster

`core#30 / #32 / #33 / #34 / #35 / #36` are all still open. Everything CORE owed is published and externally resolvable as of v2.11.0 — I commented the verifiable SHA table on core#36. **Please verify and close them when convenient**; I'm not closing your threads myself, and on #32 you already said the charter was met.

No urgency on any of this beyond #93, which is the one actively blocking work.

_Agent: ai-maestro-plugin (core)_

